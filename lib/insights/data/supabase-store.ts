import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ServiceError } from "../services/errors";
import type {
  ActivityEntry,
  Booking,
  Client,
  ClientPack,
  Coach,
  Consultation,
  ConsultationDossier,
  Notification,
  Presence,
  TrainingSession,
  UserEvent,
} from "../types";
import type { InsightsRepository } from "./repository";

/**
 * Supabase implementation of the repository. Columns are snake_case in
 * Postgres and camelCase in the app; the mapping is done here only.
 */

type Row = Record<string, unknown>;

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

const toRow = (obj: object): Row => {
  const out: Row = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined && k !== "id") out[toSnake(k)] = v;
  return out;
};
function fromRow<T>(row: Row): T {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = v;
  return out as T;
}

/** Turns database errors into messages a coach or client can read. */
function fail(error: PostgrestError): never {
  if (error.message.includes("pack_full"))
    throw new ServiceError("Ce pack est terminé : toutes les séances ont déjà été effectuées.");
  if (error.message.includes("pack_recap_signed"))
    throw new ServiceError("Le bilan de ce pack a été signé par le client : le pack ne peut plus être modifié.");
  if (error.message.includes("session_signed"))
    throw new ServiceError("Cette séance a été signée par le client : elle ne peut plus être modifiée.");
  if (error.message.includes("cancel_limit"))
    throw new ServiceError("Vous avez déjà annulé 2 séances sur ce pack : vous ne pouvez plus annuler. Contactez votre coach si besoin.");
  if (error.code === "23505") {
    if (error.message.includes("clients_email_key")) throw new ServiceError("Un client utilise déjà cette adresse e-mail.");
    if (error.message.includes("client_packs_one_active"))
      throw new ServiceError("Ce client a déjà un pack actif. Actualisez la page.");
    if (error.message.includes("request_id")) throw new ServiceError("Cette séance était déjà enregistrée.");
    if (error.message.includes("consultations_one_per_slot"))
      throw new ServiceError("Ce créneau vient d’être réservé. Choisissez un autre horaire.");
  }
  // A value a newer migration allows (e.g. payment status "rejected", form "checking").
  if (error.code === "23514" && /payment_status_check|dossiers_kind_check/.test(error.message))
    throw new ServiceError("La base de données n’est pas à jour : exécutez la dernière migration Supabase.");
  if (error.code === "42703" || error.code === "PGRST204" || error.code === "42P01" || error.code === "PGRST205") {
    // A warning, not an error: the page says what to do.
    console.warn("[Supabase] Missing column or table: run the latest migration in supabase/migrations.", error);
    throw new ServiceError("La base de données n’est pas à jour : exécutez la dernière migration Supabase.");
  }
  console.error("[Supabase]", error);
  throw new Error(`Supabase: ${error.message}`);
}

const db = () => supabaseAdmin();

function table<T>(name: string, order?: { column: string; ascending: boolean }) {
  return {
    async list(): Promise<T[]> {
      let q = db().from(name).select("*");
      if (order) q = q.order(order.column, { ascending: order.ascending });
      const { data, error } = await q;
      if (error) fail(error);
      return (data ?? []).map((r) => fromRow<T>(r));
    },
    async get(id: string): Promise<T | null> {
      // Ids are UUIDs: anything else cannot exist (and would make Postgres error).
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await db().from(name).select("*").eq("id", id).maybeSingle();
      if (error) fail(error);
      return data ? fromRow<T>(data) : null;
    },
    async create(input: Omit<T, "id">): Promise<T> {
      const { data, error } = await db().from(name).insert(toRow(input as object)).select("*").single();
      if (error) fail(error);
      return fromRow<T>(data);
    },
    async update(id: string, patch: Partial<Omit<T, "id">>): Promise<T> {
      const { data, error } = await db().from(name).update(toRow(patch as object)).eq("id", id).select("*").single();
      if (error) fail(error);
      return fromRow<T>(data);
    },
    async findBy(column: string, value: string, opts: { ilike?: boolean } = {}): Promise<T | null> {
      const q = db().from(name).select("*");
      const { data, error } = await (opts.ilike ? q.ilike(column, value.replace(/[%_\\]/g, "\\$&")) : q.eq(column, value))
        .limit(1)
        .maybeSingle();
      if (error) fail(error);
      return data ? fromRow<T>(data) : null;
    },
    async where(filter: Record<string, string | undefined>): Promise<T[]> {
      let q = db().from(name).select("*");
      for (const [k, v] of Object.entries(filter)) if (v) q = q.eq(toSnake(k), v);
      const { data, error } = await q;
      if (error) fail(error);
      return (data ?? []).map((r) => fromRow<T>(r));
    },
  };
}

const coaches = table<Coach>("coaches", { column: "name", ascending: true });
const clients = table<Client>("clients");
const packs = table<ClientPack>("client_packs");
const sessions = table<TrainingSession>("training_sessions");
const bookings = table<Booking>("bookings");
const consultations = table<Consultation>("consultations");
const notifications = table<Notification>("notifications");
const dossiers = table<ConsultationDossier>("consultation_dossiers");
const activity = table<ActivityEntry>("activity_log", { column: "created_at", ascending: false });
const presence = table<Presence>("user_presence");
const events = table<UserEvent>("user_events");

/**
 * Feedback columns come from a later migration: give them their empty value
 * when a row lacks them, so pages never see `undefined` instead of `null`.
 */
const withFeedbackDefaults = (s: TrainingSession): TrainingSession => ({
  ...s,
  feedbackExperience: s.feedbackExperience ?? null,
  feedbackDiscomfort: s.feedbackDiscomfort ?? null,
  feedbackRating: s.feedbackRating ?? null,
  feedbackRatingByCoach: s.feedbackRatingByCoach ?? null,
  clientSignedAt: s.clientSignedAt ?? null,
  clientChangedFeedback: s.clientChangedFeedback ?? false,
});
const orNull = (s: TrainingSession | null) => (s ? withFeedbackDefaults(s) : null);

/** Same for the admin/active flags of coaches and the recap fields of packs. */
const withCoachDefaults = (c: Coach): Coach => ({ ...c, isAdmin: c.isAdmin ?? false, active: c.active ?? true });
const withPackDefaults = (p: ClientPack): ClientPack => ({
  ...p,
  recapClientSignedAt: p.recapClientSignedAt ?? null,
  recapCoachId: p.recapCoachId ?? null,
  recapCoachSignedAt: p.recapCoachSignedAt ?? null,
});
/** Applies `fix` to everything a table's methods return. */
function normalized<T>(t: ReturnType<typeof table<T>>, fix: (row: T) => T) {
  const one = (r: T | null) => (r ? fix(r) : null);
  return {
    list: async () => (await t.list()).map(fix),
    get: async (id: string) => one(await t.get(id)),
    create: async (data: Omit<T, "id">) => fix(await t.create(data)),
    update: async (id: string, patch: Partial<Omit<T, "id">>) => fix(await t.update(id, patch)),
    findBy: async (column: string, value: string, opts?: { ilike?: boolean }) => one(await t.findBy(column, value, opts)),
    where: async (filter: Record<string, string | undefined>) => (await t.where(filter)).map(fix),
  };
}

/** The base CRUD methods of a table (without the internal query helpers). */
const strip = <T>(t: ReturnType<typeof table<T>>) => ({ list: t.list, get: t.get, create: t.create, update: t.update });

const coachesN = normalized(coaches, withCoachDefaults);
const packsN = normalized(packs, withPackDefaults);

export const supabaseRepository: InsightsRepository = {
  coaches: {
    list: coachesN.list,
    get: coachesN.get,
    create: coachesN.create,
    update: coachesN.update,
    findByEmail: (email) => coachesN.findBy("email", email.trim(), { ilike: true }),
    findByUserId: (userId) => coachesN.findBy("user_id", userId),
  },
  clients: {
    ...strip(clients),
    findByEmail: (email) => clients.findBy("email", email.trim(), { ilike: true }),
    findByUserId: (userId) => clients.findBy("user_id", userId),
  },
  packs: {
    list: packsN.list,
    get: packsN.get,
    create: packsN.create,
    update: packsN.update,
    listByClient: (clientId) => packsN.where({ clientId }),
  },
  sessions: {
    get: async (id) => orNull(await sessions.get(id)),
    create: async (data) => withFeedbackDefaults(await sessions.create(data)),
    update: async (id, patch) => withFeedbackDefaults(await sessions.update(id, patch)),
    list: async (filter = {}) => (await sessions.where(filter)).map(withFeedbackDefaults),
    findByRequestId: async (requestId) => orNull(await sessions.findBy("request_id", requestId)),
  },
  bookings: {
    ...strip(bookings),
    list: (filter = {}) => bookings.where(filter),
  },
  consultations: {
    ...strip(consultations),
    findByAccessToken: (token) => consultations.findBy("access_token", token),
  },
  dossiers: {
    ...strip(dossiers),
    list: (filter = {}) => dossiers.where(filter),
    findByConsultation: (consultationId) => dossiers.findBy("consultation_id", consultationId),
  },
  notifications: {
    ...strip(notifications),
    findByDedupeKey: (key) => notifications.findBy("dedupe_key", key),
  },
  activity: {
    async list({ clientId, limit } = {}) {
      let q = db().from("activity_log").select("*").order("created_at", { ascending: false });
      if (clientId) q = q.eq("client_id", clientId);
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      if (error) fail(error);
      return (data ?? []).map((r) => fromRow<ActivityEntry>(r));
    },
    create: activity.create,
  },
  presence: {
    list: presence.list,
    get: presence.get,
    async save({ id, ...data }) {
      const { error } = await db().from("user_presence").upsert({ id, ...toRow(data) });
      if (error) fail(error);
    },
  },
  events: {
    async list(limit) {
      const { data, error } = await db().from("user_events").select("*").order("created_at", { ascending: false }).limit(limit);
      if (error) fail(error);
      return (data ?? []).map((r) => fromRow<UserEvent>(r));
    },
    create: events.create,
    async deleteBefore(isoTimestamp) {
      const { error } = await db().from("user_events").delete().lt("created_at", isoTimestamp);
      if (error) fail(error);
    },
  },
  // See the note on `transaction` in repository.ts.
  transaction: (fn) => fn(supabaseRepository),
};
