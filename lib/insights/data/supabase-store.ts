import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ServiceError } from "../services/errors";
import type { ActivityEntry, Booking, Client, ClientPack, Coach, Consultation, Notification, TrainingSession } from "../types";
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
const activity = table<ActivityEntry>("activity_log", { column: "created_at", ascending: false });

/** The base CRUD methods of a table (without the internal query helpers). */
const strip = <T>(t: ReturnType<typeof table<T>>) => ({ list: t.list, get: t.get, create: t.create, update: t.update });

export const supabaseRepository: InsightsRepository = {
  coaches: {
    ...strip(coaches),
    findByEmail: (email) => coaches.findBy("email", email.trim(), { ilike: true }),
    findByUserId: (userId) => coaches.findBy("user_id", userId),
  },
  clients: {
    ...strip(clients),
    findByEmail: (email) => clients.findBy("email", email.trim(), { ilike: true }),
    findByUserId: (userId) => clients.findBy("user_id", userId),
  },
  packs: {
    ...strip(packs),
    listByClient: (clientId) => packs.where({ clientId }),
  },
  sessions: {
    ...strip(sessions),
    list: (filter = {}) => sessions.where(filter),
    findByRequestId: (requestId) => sessions.findBy("request_id", requestId),
  },
  bookings: {
    ...strip(bookings),
    list: (filter = {}) => bookings.where(filter),
  },
  consultations: {
    ...strip(consultations),
    findByAccessToken: (token) => consultations.findBy("access_token", token),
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
  // See the note on `transaction` in repository.ts.
  transaction: (fn) => fn(supabaseRepository),
};
