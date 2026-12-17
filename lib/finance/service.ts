import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { assertAdmin } from "@/lib/insights/auth/access";
import { repo } from "@/lib/insights/data";
import { formatDate } from "@/lib/insights/domain/dates";
import { ServiceError } from "@/lib/insights/services/errors";
import { takenConsultationSlots } from "@/lib/insights/services/public-booking";
import type { Client, Coach, PaymentMethod } from "@/lib/insights/types";
import { isPromoCode } from "@/lib/collaborators/model";
import { dakarNow, openSlots } from "@/lib/consultation-slots";
import { pafInbox, sendMailQuietly } from "@/lib/mail";
import { planInfo, planLabel, usualPrice, type PackPlan, type Plan } from "@/lib/packs";
import { consultationPrice, paymentLabel } from "@/lib/payment";
import { formatPrice, programmes, site } from "@/lib/site";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { REFERENCE_USED } from "./reference";
import type { Expense, ExpenseCategory, FinanceMethod, Source, Transaction, TransactionStatus } from "./model";

/**
 * Packs sold, payments, referrals and expenses, server side. Anything that
 * touches several tables runs as one database function (see the
 * 20261217200000_packs_budget_referrals migration): all of it or nothing.
 *
 * Callers checked who is signed in; money decisions check the admin again here.
 */

const db = () => supabaseAdmin();
type Row = Record<string, unknown>;
const OUTDATED = "La base de données n’est pas à jour : exécutez la dernière migration Supabase.";

const MESSAGES: Record<string, string> = {
  reference_used: REFERENCE_USED,
  referral_off: "Les codes de parrainage ne sont pas acceptés en ce moment.",
  referral_unknown: "Ce code de parrainage n’existe pas.",
  referral_full: "Ce code de parrainage a atteint son nombre maximum d’utilisations.",
  referral_not_new: "Les codes de parrainage sont réservés aux nouveaux clients.",
  already_client:
    "Cette adresse e-mail est déjà celle d’un client. Pour renouveler votre pack, contactez votre coach.",
  client_exists:
    "Une fiche client existe déjà avec cette adresse e-mail : enregistrez le paiement en renouvelant le pack depuis sa fiche, puis annulez cette inscription.",
  client_missing: "Client introuvable.",
  coach_missing: "Choisissez un coach.",
  registration_missing: "Inscription introuvable.",
  price_locked: "Le tarif de cette inscription ne peut plus être modifié.",
  payment_closed: "Ce paiement ne peut plus être modifié.",
  payment_missing: "Paiement introuvable.",
  payment_decided: "Ce paiement a déjà été traité. Actualisez la page.",
  not_paid: "Votre paiement doit être vérifié avant de choisir un rendez-vous.",
  already_booked: "Vous avez déjà un rendez-vous.",
  expense_missing: "Dépense introuvable.",
  promo_unknown: "Ce code promo n’existe pas.",
  promo_inactive: "Ce code promo n’est pas actif.",
  promo_self: "Vous ne pouvez pas utiliser votre propre code promo.",
  promo_not_new: "Les codes promo sont réservés aux nouveaux clients.",
  collaborator_missing: "Collaborateur introuvable.",
  collaborator_decided: "C’est déjà fait. Actualisez la page.",
  payout_changed: "Le montant à verser a changé. Actualisez la page.",
};

type DbError = { code?: string; message: string };

function fail(error: DbError): never {
  const key = /paf:([a-z_]+)/.exec(error.message)?.[1];
  if (key && MESSAGES[key]) throw new ServiceError(MESSAGES[key]);
  // 23514 on a plan: a kind of pack the database does not know yet.
  if (["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(error.code ?? "") || (error.code === "23514" && error.message.includes("plan_check"))) {
    // A warning, not an error: the page says what to do.
    console.warn("[finance] Missing table or function: run the latest migration.", error.message);
    throw new ServiceError(OUTDATED);
  }
  if (error.code === "23505") {
    if (error.message.includes("payments_reference_once")) throw new ServiceError(MESSAGES.reference_used);
    if (error.message.includes("clients_email_key")) throw new ServiceError("Un client utilise déjà cette adresse e-mail.");
    if (error.message.includes("consultations_one_per_slot"))
      throw new ServiceError("Ce créneau vient d’être réservé. Choisissez un autre horaire.");
    if (error.message.includes("expense_categories_name_key")) throw new ServiceError("Cette catégorie existe déjà.");
  }
  throw new Error(`Supabase: ${error.message}`);
}

/** null when the tables don't exist yet, so a page can say which step is missing instead of failing. */
export async function ifReady<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (e) {
    if (e instanceof ServiceError && e.message === OUTDATED) return null;
    throw e;
  }
}

export async function rpc<T>(name: string, args: Row): Promise<T> {
  const { data, error } = await db().rpc(name, args);
  if (error) fail(error);
  return data as T;
}

const PAGE = 1000;
/** Every row of a table. Supabase returns at most 1000 at a time: totals need them all. */
export async function all(table: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db().from(table).select("*").order("id").range(from, from + PAGE - 1);
    if (error) fail(error);
    rows.push(...((data ?? []) as Row[]));
    if ((data ?? []).length < PAGE) return rows;
  }
}

export async function one(table: string, column: string, value: string): Promise<Row | null> {
  const { data, error } = await db().from(table).select("*").eq(column, value).maybeSingle();
  if (error) fail(error);
  return data as Row | null;
}

const str = (v: unknown) => (v as string | null) ?? null;
const day = (v: unknown) => String(v ?? "").slice(0, 10);

/* ------------------------------------------------------------------ */
/* Online registration                                                 */
/* ------------------------------------------------------------------ */

export type RegistrationInput = {
  plan: Plan;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  birthDate: string;
  goals: string;
  code: string;
};

export const registrationUrl = (token: string) => `${site.url}/inscription/${token}`;
const SIGNATURE = "L’équipe Peak Athletic Force";

export async function register(input: RegistrationInput): Promise<string> {
  const plan = planInfo(input.plan);
  // The price always comes from the server, never from the form.
  const price = usualPrice(input.plan, 12, true);
  const token = await rpc<string>(isPromoCode(input.code) ? "create_collaborator_registration" : "create_registration", {
    p: {
      token: randomBytes(24).toString("base64url"),
      plan: input.plan,
      first_name: input.firstName,
      last_name: input.lastName,
      phone: input.phone,
      email: input.email,
      birth_date: input.birthDate,
      goals: input.goals,
      code: input.code,
      price,
      label: planLabel(input.plan, 12),
    },
  });
  const next = plan.custom
    ? "Les cofondateurs définissent votre tarif personnalisé. Vous recevrez un e-mail dès qu’il est prêt."
    : "Il reste à payer par Wave ou Orange Money, puis à saisir la référence de la transaction.";
  await Promise.all([
    sendMailQuietly({
      to: input.email,
      subject: `Votre inscription au pack ${plan.name}`,
      text: [`Bonjour ${input.firstName},`, `Votre inscription au pack ${plan.name} est enregistrée. ${next}`, `Votre page d’inscription, à garder : ${registrationUrl(token)}`, SIGNATURE].join("\n\n"),
    }),
    sendMailQuietly({
      to: pafInbox(),
      subject: `Nouvelle inscription : ${input.firstName} ${input.lastName}, pack ${plan.name}`,
      text: [
        `${input.firstName} ${input.lastName} s’est inscrit(e) au pack ${plan.name}.`,
        `Téléphone : ${input.phone}\nE-mail : ${input.email}`,
        `${plan.custom ? "Fixez son tarif" : "Suivez son paiement"} dans PAF Insights : ${site.url}/insights/inscriptions`,
      ].join("\n\n"),
    }),
  ]);
  return token;
}

const TOKEN = /^[A-Za-z0-9_-]{32}$/;

export type RegistrationView = {
  plan: Plan;
  firstName: string;
  listPrice: number | null;
  discount: number;
  amount: number | null;
  step: "quote" | "pay" | "review" | "book" | "approval" | "confirmed" | "completed" | "cancelled";
  method: PaymentMethod | null;
  reference: string | null;
  /** Why the last reference was refused. */
  rejected: boolean;
  rejectReason: string | null;
  appointment: { date: string; time: string } | null;
  /** The last requested slot was declined: choose another one. */
  declined: boolean;
};

/** What a person sees on their private registration page. */
export async function getRegistration(token: string): Promise<RegistrationView | null> {
  if (!TOKEN.test(token)) return null;
  const r = await one("pack_registrations", "access_token", token);
  if (!r) return null;
  const [p, c] = await Promise.all([
    one("payments", "registration_id", r.id as string),
    r.consultation_id ? repo.consultations.get(r.consultation_id as string) : null,
  ]);
  const paid = r.status === "converted" && p?.status === "paid";
  const live = c && c.status !== "cancelled" ? c : null;
  const step: RegistrationView["step"] =
    r.status === "cancelled" || p?.status === "cancelled"
      ? "cancelled"
      : !p
        ? "quote"
        : !paid
          ? p.status === "submitted"
            ? "review"
            : "pay"
          : !live
            ? "book"
            : live.status === "completed"
              ? "completed"
              : live.approval === "pending"
                ? "approval"
                : "confirmed";
  return {
    plan: r.plan as Plan,
    firstName: r.first_name as string,
    listPrice: (p?.list_price as number) ?? null,
    discount: (p?.discount as number) ?? 0,
    amount: (p?.amount as number) ?? null,
    step,
    method: (p?.method === "wave" || p?.method === "orange_money" ? p.method : null) as PaymentMethod | null,
    reference: str(p?.reference),
    rejected: p?.status === "rejected",
    rejectReason: str(p?.reject_reason),
    appointment: live ? { date: live.date, time: live.time } : null,
    declined: !live && !!c,
  };
}

export async function submitRegistrationPayment(token: string, method: PaymentMethod, reference: string) {
  if (!TOKEN.test(token)) throw new ServiceError(MESSAGES.registration_missing);
  const id = await rpc<string>("submit_registration_payment", { p_token: token, p_method: method, p_reference: reference });
  const p = await one("payments", "id", id);
  if (!p) return;
  await sendMailQuietly({
    to: pafInbox(),
    subject: `Paiement à vérifier : ${p.payer_name}, ${p.label}`,
    text: [
      `${p.payer_name} déclare avoir payé ${formatPrice(p.amount as number)} par ${paymentLabel(method)} (${p.label}).`,
      `Référence de la transaction : ${reference}`,
      `Vérifiez l’argent reçu, puis confirmez le paiement : ${site.url}/insights/inscriptions`,
    ].join("\n\n"),
  });
}

/** The appointment waits for an admin: nothing is confirmed here. */
export async function bookRegistration(token: string, date: string, time: string) {
  if (!TOKEN.test(token)) throw new ServiceError(MESSAGES.registration_missing);
  if (!openSlots(date, dakarNow(), new Set(await takenConsultationSlots())).includes(time))
    throw new ServiceError("Ce créneau n’est plus disponible. Choisissez un autre horaire.");
  const coaches = await repo.coaches.list();
  const doctor = coaches.find((c) => /aroua/i.test(c.name)) ?? coaches[0];
  if (!doctor) throw new Error("Aucun professionnel n’est configuré.");
  const id = await rpc<string>("book_registration", { p_token: token, p_date: date, p_time: time, p_professional: doctor.id });
  const c = await repo.consultations.get(id);
  if (!c) return;
  await repo.activity.create({
    type: "consultation_created",
    clientId: c.clientId,
    coachId: doctor.id,
    message: `Rendez-vous demandé : ${c.type.toLowerCase()} avec ${c.clientName} le ${formatDate(date)} à ${time}.`,
    createdAt: new Date().toISOString(),
  });
  await sendMailQuietly({
    to: pafInbox(),
    subject: `Rendez-vous à confirmer : ${c.clientName}, ${formatDate(date)} à ${time}`,
    text: [`${c.clientName} demande un rendez-vous le ${formatDate(date)} à ${time}.`, `Confirmez-le ou refusez-le : ${site.url}/insights/consultations`].join("\n\n"),
  });
}

/** An admin accepts or declines a requested appointment; the client is told by e-mail. */
export async function decideAppointment(actor: Coach, id: string, accept: boolean) {
  assertAdmin(actor);
  // One decision only, even if two admins click together.
  const { data, error } = await db()
    .from("consultations")
    .update(accept ? { approval: "confirmed" } : { approval: "rejected", status: "cancelled" })
    .eq("id", id)
    .eq("approval", "pending")
    .eq("status", "scheduled")
    .select("*");
  if (error) fail(error);
  const c = data?.[0] as Row | undefined;
  if (!c) throw new ServiceError("Ce rendez-vous a déjà été traité.");
  const when = `${formatDate(c.date as string)} à ${c.time}`;
  await repo.activity.create({
    type: "consultation_updated",
    clientId: str(c.client_id),
    coachId: actor.id,
    message: `Rendez-vous de ${c.client_name} le ${when} ${accept ? "confirmé" : "refusé"}.`,
    createdAt: new Date().toISOString(),
  });
  const reg = await one("pack_registrations", "consultation_id", id);
  if (!reg) return { mailed: false };
  const link = registrationUrl(reg.access_token as string);
  const mailed = await sendMailQuietly({
    to: reg.email as string,
    subject: accept ? `Rendez-vous confirmé : ${when}` : "Votre rendez-vous : choisissez un autre créneau",
    text: [
      `Bonjour ${reg.first_name},`,
      accept
        ? `Votre consultation du ${when} est confirmée. Nous vous attendons à Fann Hock, Rue 53, Résidence Loulou, Dakar.`
        : `Nous ne pouvons pas vous recevoir le ${when}. Choisissez un autre créneau sur votre page d’inscription.`,
      link,
      SIGNATURE,
    ].join("\n\n"),
  });
  return { mailed };
}

/* ------------------------------------------------------------------ */
/* Dashboard: registrations and payments (admins)                      */
/* ------------------------------------------------------------------ */

export type AdminRegistration = {
  id: string;
  paymentId: string | null;
  plan: Plan;
  name: string;
  phone: string;
  email: string;
  birthDate: string;
  goals: string;
  createdAt: string;
  status: "quote" | "open" | "converted" | "cancelled";
  paymentStatus: string | null;
  listPrice: number | null;
  discount: number;
  amount: number | null;
  method: string | null;
  reference: string | null;
  code: string | null;
  referrer: string | null;
  clientId: string | null;
};

export async function listRegistrations(actor: Coach): Promise<AdminRegistration[]> {
  assertAdmin(actor);
  const [regs, pays, refs, clients, brought, collaborators] = await Promise.all([
    all("pack_registrations"),
    all("payments"),
    all("referrals"),
    repo.clients.list(),
    // Nothing before the collaborators migration.
    ifReady(all("collaborator_clients")),
    ifReady(all("collaborators")),
  ]);
  const promoOf = new Map((brought ?? []).map((b) => [b.registration_id, { discount: b.discount as number, owner: collaborators?.find((c) => c.id === b.collaborator_id) }]));
  const payOf = new Map(pays.filter((p) => p.registration_id).map((p) => [p.registration_id, p]));
  const refOf = new Map(refs.filter((r) => r.registration_id).map((r) => [r.registration_id, r]));
  return regs
    .map((r) => {
      const p = payOf.get(r.id);
      const ref = refOf.get(r.id);
      const owner = clients.find((c) => c.id === ref?.referrer_client_id);
      const promo = promoOf.get(r.id);
      return {
        id: r.id as string,
        paymentId: str(p?.id),
        plan: r.plan as Plan,
        name: `${r.first_name} ${r.last_name}`,
        phone: r.phone as string,
        email: r.email as string,
        birthDate: day(r.birth_date),
        goals: r.goals as string,
        createdAt: r.created_at as string,
        status: r.status as AdminRegistration["status"],
        paymentStatus: str(p?.status),
        listPrice: (p?.list_price as number) ?? null,
        discount: (p?.discount as number) ?? (ref?.new_client_discount as number) ?? promo?.discount ?? 0,
        amount: (p?.amount as number) ?? null,
        method: str(p?.method),
        reference: str(p?.reference),
        code: str(ref?.code ?? promo?.owner?.promo_code),
        referrer: owner ? `${owner.firstName} ${owner.lastName}` : promo?.owner ? `${promo.owner.first_name} ${promo.owner.last_name}` : null,
        clientId: str(r.client_id),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Registrations an admin has to act on: a price to set or a payment to verify. */
export async function registrationsToHandle(): Promise<number> {
  try {
    const [regs, pays] = await Promise.all([
      db().from("pack_registrations").select("id").eq("status", "quote"),
      db().from("payments").select("id").eq("status", "submitted"),
    ]);
    return (regs.data?.length ?? 0) + (pays.data?.length ?? 0);
  } catch {
    return 0;
  }
}

export async function setPremiumPrice(actor: Coach, registrationId: string, price: number) {
  assertAdmin(actor);
  const min = planInfo("premium").price;
  if (!Number.isInteger(price) || price < min || price > 10_000_000)
    throw new ServiceError(`Le tarif Premium commence à ${formatPrice(min)}.`);
  await rpc("set_registration_price", { p_registration: registrationId, p_price: price, p_label: planLabel("premium", 12), p_actor: actor.id });
  const [r, p] = await Promise.all([one("pack_registrations", "id", registrationId), one("payments", "registration_id", registrationId)]);
  if (!r || !p) return;
  await sendMailQuietly({
    to: r.email as string,
    subject: "Votre tarif Premium est prêt",
    text: [
      `Bonjour ${r.first_name},`,
      `Les cofondateurs ont défini votre tarif pour le pack Premium : ${formatPrice(p.amount as number)}${(p.discount as number) > 0 ? ` (remise de ${formatPrice(p.discount as number)} déduite)` : ""}.`,
      `Pour continuer, payez par Wave ou Orange Money depuis votre page d’inscription : ${registrationUrl(r.access_token as string)}`,
      SIGNATURE,
    ].join("\n\n"),
  });
}

export type ConfirmInput = { method: FinanceMethod; reference: string; paidOn: string; coachId: string | null };

function checkPaidOn(paidOn: string) {
  if (paidOn > dakarNow().date) throw new ServiceError("La date du paiement ne peut pas être dans le futur.");
}

/** The admin saw the money arrive. Creates the client and pack of an online registration. */
export async function confirmPayment(actor: Coach, id: string, input: ConfirmInput) {
  assertAdmin(actor);
  checkPaidOn(input.paidOn);
  const clientId = await rpc<string | null>("confirm_payment", {
    p_payment: id,
    p_method: input.method,
    p_reference: input.reference,
    p_paid_on: input.paidOn,
    p_coach: input.coachId,
    p_actor: actor.id,
  });
  const p = await one("payments", "id", id);
  const r = p?.registration_id ? await one("pack_registrations", "id", p.registration_id as string) : null;
  if (p && r && !r.consultation_id)
    await sendMailQuietly({
      to: r.email as string,
      subject: "Paiement reçu : choisissez votre rendez-vous",
      text: [
        `Bonjour ${r.first_name},`,
        `Nous avons bien reçu votre paiement de ${formatPrice(p.amount as number)}. Merci !`,
        `Choisissez maintenant la date de votre consultation initiale : ${registrationUrl(r.access_token as string)}`,
        SIGNATURE,
      ].join("\n\n"),
    });
  return { clientId, name: (p?.payer_name as string) ?? "" };
}

export async function changePayment(actor: Coach, id: string, action: "reject" | "undo" | "cancel", reason: string) {
  assertAdmin(actor);
  await rpc("change_payment", { p_payment: id, p_action: action, p_reason: reason, p_actor: actor.id });
  if (action !== "reject") return;
  const p = await one("payments", "id", id);
  const r = p?.registration_id ? await one("pack_registrations", "id", p.registration_id as string) : null;
  if (p && r)
    await sendMailQuietly({
      to: r.email as string,
      subject: "Votre paiement n’a pas été trouvé",
      text: [
        `Bonjour ${r.first_name},`,
        `Nous n’avons pas pu valider votre paiement (référence « ${p.reference} »).${reason ? ` ${reason}` : ""}`,
        `Vérifiez la référence dans votre application, puis renvoyez-la ici : ${registrationUrl(r.access_token as string)}`,
        SIGNATURE,
      ].join("\n\n"),
    });
}

export async function cancelRegistration(actor: Coach, id: string) {
  assertAdmin(actor);
  await rpc("cancel_registration", { p_registration: id, p_actor: actor.id });
}

/* ------------------------------------------------------------------ */
/* Packs started from the dashboard                                    */
/* ------------------------------------------------------------------ */

export type PackSale = {
  plan: PackPlan | null;
  sessions: number;
  startDate: string;
  expiresAt: string | null;
  /** Null: the usual price. Only an admin can set another one. */
  price: number | null;
  paid: boolean;
  method: FinanceMethod | null;
  reference: string;
  paidOn: string;
  /** Referral code given by a new client. */
  code: string;
};

export type NewClient = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  coachId: string;
  status: "active" | "inactive";
  notes: string;
  birthDate: string | null;
};

/** Creates a client with a first pack, or renews the pack of `client`. Records what is due or paid. */
export async function startPack(actor: Coach, client: NewClient | string, sale: PackSale): Promise<string> {
  const renewal = typeof client === "string";
  if (isPromoCode(sale.code ?? "")) throw new ServiceError("Les codes promo des collaborateurs fonctionnent uniquement pour une inscription sur le site.");
  const usual = usualPrice(sale.plan, sale.sessions, !renewal);
  let price = actor.isAdmin ? (sale.price ?? usual) : usual;
  if (price === null && renewal) {
    // Premium: same price as the last time, until an admin changes it.
    const before = (await all("payments"))
      .filter((p) => p.client_id === client && p.plan === sale.plan && p.status !== "cancelled")
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
    price = (before?.list_price as number) ?? null;
  }
  if (price === null)
    throw new ServiceError(actor.isAdmin ? "Indiquez le tarif du pack Premium." : "Le tarif Premium est fixé par un administrateur.");
  // Only an admin can say that money was received.
  const paid = actor.isAdmin && sale.paid;
  if (paid) checkPaidOn(sale.paidOn);
  return rpc<string>("start_pack", {
    p_client: renewal ? client : null,
    p_actor: actor.id,
    p: {
      ...(renewal
        ? {}
        : {
            first_name: client.firstName,
            last_name: client.lastName,
            phone: client.phone,
            email: client.email,
            coach_id: client.coachId,
            status: client.status,
            notes: client.notes,
            birth_date: client.birthDate ?? "",
            code: sale.code,
          }),
      plan: sale.plan ?? "",
      sessions: sale.sessions,
      start: sale.startDate,
      expires: sale.expiresAt ?? "",
      label: planLabel(sale.plan, sale.sessions),
      price,
      paid,
      method: sale.method,
      reference: sale.reference,
      paid_on: sale.paidOn,
    },
  });
}

/* ------------------------------------------------------------------ */
/* Budget (admins)                                                     */
/* ------------------------------------------------------------------ */

const PAYMENT_STATUS: Record<string, TransactionStatus> = {
  pending: "due",
  submitted: "review",
  paid: "paid",
  rejected: "rejected",
  cancelled: "cancelled",
  approved: "paid",
};

/** Every incoming payment of PAF, read where it is recorded: nothing is copied. */
async function listTransactions(): Promise<Transaction[]> {
  const [pays, purchases, ebooks, programmePays, enrollments, members, consultations] = await Promise.all([
    all("payments"),
    all("ebook_purchases"),
    all("ebooks"),
    all("programme_payments"),
    all("programme_enrollments"),
    all("programme_members"),
    all("consultations"),
  ]);
  const memberName = new Map(members.map((m) => [m.id, `${m.first_name} ${m.last_name}`]));
  const ebookTitle = new Map(ebooks.map((b) => [b.id, b.title as string]));
  const enrollment = new Map(enrollments.map((e) => [e.id, e]));
  const base = { clientId: null, plan: null, discount: 0, registrationId: null };

  const packs: Transaction[] = pays.map((p) => {
    const plan = str(p.plan) as PackPlan | null;
    const source: Source = p.kind === "other" ? "other" : p.kind === "pack_renewal" ? "renewal" : plan ? `new_${plan}` : "new_custom";
    return {
      id: p.id as string,
      origin: "payments",
      date: p.status === "paid" ? day(p.paid_on) : day(p.created_at),
      client: p.payer_name as string,
      clientId: str(p.client_id),
      source,
      plan,
      label: p.label as string,
      listPrice: p.list_price as number,
      discount: p.discount as number,
      amount: p.amount as number,
      method: str(p.method),
      reference: str(p.reference),
      status: PAYMENT_STATUS[p.status as string],
      // A registration paid for the first time also needs a coach.
      registrationId: p.client_id ? null : str(p.registration_id),
    };
  });

  const books: Transaction[] = purchases.map((p) => ({
    ...base,
    id: p.id as string,
    origin: "ebook",
    date: day(p.status === "approved" ? p.decided_at : p.submitted_at),
    client: memberName.get(p.member_id) ?? "",
    source: "ebook",
    label: ebookTitle.get(p.ebook_id) ?? "E-book",
    listPrice: p.amount as number,
    amount: p.amount as number,
    method: str(p.method),
    reference: str(p.reference),
    // "pending" means a reference was sent here, unlike the pack payments.
    status: p.status === "pending" ? "review" : PAYMENT_STATUS[p.status as string],
  }));

  const online: Transaction[] = programmePays.map((p) => {
    const e = enrollment.get(p.enrollment_id);
    return {
      ...base,
      id: p.id as string,
      origin: "programme",
      date: day(p.status === "paid" ? p.decided_at : p.submitted_at),
      client: memberName.get(e?.member_id) ?? "",
      source: "online",
      label: programmes.find((x) => x.slug === e?.programme_slug)?.title ?? "Programme en ligne",
      listPrice: p.amount as number,
      amount: p.amount as number,
      method: str(p.method),
      reference: str(p.reference),
      status: PAYMENT_STATUS[p.status as string],
    };
  });

  const visits: Transaction[] = consultations
    .filter((c) => c.payment_status && c.payment_status !== "none")
    // Booked, never paid and cancelled: nothing is owed.
    .filter((c) => c.payment_status === "paid" || c.status !== "cancelled")
    .flatMap((c) => {
      const price = consultationPrice(c.type as string);
      const received = (c.payment_amount_received as number | null) ?? null;
      const paid = c.payment_status === "paid";
      const amount = paid ? (received ?? price) : price;
      if (!amount) return [];
      const status: TransactionStatus = paid ? "paid" : c.payment_status === "submitted" ? "review" : c.payment_status === "rejected" ? "rejected" : "due";
      return [
        {
          ...base,
          id: c.id as string,
          origin: "consultation" as const,
          date: day(paid ? c.paid_at : c.created_at),
          client: c.client_name as string,
          clientId: str(c.client_id),
          source: "consultation" as const,
          label: c.type as string,
          listPrice: amount,
          amount,
          method: str(c.payment_method),
          reference: str(c.payment_reference),
          status,
        },
      ];
    });

  return [...packs, ...books, ...online, ...visits].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

export type LogEntry = { id: number; actor: string; message: string; amount: number | null; createdAt: string };

export async function getBudget(actor: Coach) {
  assertAdmin(actor);
  const [transactions, rows, categoryRows, log] = await Promise.all([
    listTransactions(),
    all("expenses"),
    all("expense_categories"),
    db().from("finance_log").select("*").order("id", { ascending: false }).limit(60),
  ]);
  if (log.error) fail(log.error);
  const categories: ExpenseCategory[] = categoryRows
    .map((c) => ({ id: c.id as string, name: c.name as string, builtIn: c.built_in as boolean, position: c.position as number }))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "fr"));
  const name = new Map(categories.map((c) => [c.id, c.name]));
  const expenses: Expense[] = rows
    .filter((e) => !e.deleted_at)
    .map((e) => ({
      id: e.id as string,
      label: e.label as string,
      categoryId: e.category_id as string,
      category: name.get(e.category_id as string) ?? "",
      amount: e.amount as number,
      spentOn: day(e.spent_on),
      method: e.method as FinanceMethod,
      receiptPath: str(e.receipt_path),
      receiptName: str(e.receipt_name),
    }))
    .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.id.localeCompare(a.id));
  // A category still used by a deleted expense stays too: the history needs it.
  const used = new Set(rows.map((e) => e.category_id));
  return {
    transactions,
    expenses,
    categories: categories.map((c) => ({ ...c, removable: !c.builtIn && !used.has(c.id) })),
    log: ((log.data ?? []) as Row[]).map(
      (l): LogEntry => ({ id: l.id as number, actor: l.actor_name as string, message: l.message as string, amount: (l.amount as number) ?? null, createdAt: l.created_at as string }),
    ),
  };
}

export type ExpenseInput = {
  label: string;
  categoryId: string;
  amount: number;
  spentOn: string;
  method: FinanceMethod;
  requestId: string;
  receiptPath: string | null;
  receiptName: string | null;
};

const RECEIPTS = "receipts";
const RECEIPT_PATH = /^[0-9a-f-]{36}\.(pdf|jpg|jpeg|png|webp)$/;

export async function saveExpense(actor: Coach, id: string | null, input: ExpenseInput) {
  assertAdmin(actor);
  if (!(await one("expense_categories", "id", input.categoryId))) throw new ServiceError("Choisissez une catégorie.");
  if (input.receiptPath) {
    const { data } = await db().storage.from(RECEIPTS).list("", { search: input.receiptPath });
    if (!data?.some((f) => f.name === input.receiptPath)) throw new ServiceError("Le justificatif n’a pas été reçu. Relancez l’envoi.");
  }
  await rpc("save_expense", {
    p_id: id,
    p_actor: actor.id,
    p: {
      label: input.label,
      category_id: input.categoryId,
      amount: input.amount,
      spent_on: input.spentOn,
      method: input.method,
      request_id: input.requestId,
      receipt_path: input.receiptPath,
      receipt_name: input.receiptName,
    },
  });
}

export async function deleteExpense(actor: Coach, id: string) {
  assertAdmin(actor);
  await rpc("delete_expense", { p_id: id, p_actor: actor.id });
}

/** A one-time link: the browser sends the receipt straight to the private storage. */
export async function startReceiptUpload(actor: Coach, fileName: string, contentType: string) {
  assertAdmin(actor);
  const ext = /\.([a-z0-9]{2,5})$/i.exec(fileName)?.[1].toLowerCase() ?? "";
  const path = `${randomUUID()}.${ext}`;
  if (!RECEIPT_PATH.test(path) || !/^(application\/pdf|image\/(jpeg|png|webp))$/.test(contentType))
    throw new ServiceError("Choisissez un PDF ou une image JPG, PNG ou WebP.");
  const { data, error } = await db().storage.from(RECEIPTS).createSignedUploadUrl(path);
  if (error || !data) {
    if (/bucket/i.test(error?.message ?? "")) throw new ServiceError(OUTDATED);
    throw new Error(`Supabase storage: ${error?.message}`);
  }
  return { path, signedUrl: data.signedUrl };
}

/** Link to a receipt, valid for one minute. */
export async function receiptLink(actor: Coach, expenseId: string): Promise<string | null> {
  assertAdmin(actor);
  const e = await one("expenses", "id", expenseId);
  if (!e?.receipt_path || e.deleted_at) return null;
  const { data } = await db().storage.from(RECEIPTS).createSignedUrl(e.receipt_path as string, 60);
  return data?.signedUrl ?? null;
}

async function note(actor: Coach, entity: string, message: string) {
  await rpc("finance_note", { p_actor: actor.id, p_entity: entity, p_id: null, p_message: message, p_amount: null });
}

export async function addExpenseCategory(actor: Coach, name: string) {
  assertAdmin(actor);
  const { error } = await db().from("expense_categories").insert({ name });
  if (error) fail(error);
  await note(actor, "expense_categories", `Catégorie de dépense ajoutée : ${name}.`);
}

export async function removeExpenseCategory(actor: Coach, id: string) {
  assertAdmin(actor);
  const { data, error } = await db().from("expense_categories").delete().eq("id", id).eq("built_in", false).select("*");
  if (error?.code === "23503") throw new ServiceError("Cette catégorie contient des dépenses : elle ne peut pas être supprimée.");
  if (error) fail(error);
  if (!data?.length) throw new ServiceError("Cette catégorie ne peut pas être supprimée.");
  await note(actor, "expense_categories", `Catégorie de dépense supprimée : ${(data[0] as Row).name}.`);
}

export type OtherIncome = { label: string; payer: string; clientId: string | null; amount: number; method: FinanceMethod; reference: string; paidOn: string };

export async function addOtherIncome(actor: Coach, input: OtherIncome) {
  assertAdmin(actor);
  checkPaidOn(input.paidOn);
  const client = input.clientId ? await repo.clients.get(input.clientId) : null;
  if (input.clientId && !client) throw new ServiceError("Client introuvable.");
  await rpc("add_other_income", {
    p_label: input.label,
    p_payer: client ? `${client.firstName} ${client.lastName}` : input.payer,
    p_client: client?.id ?? null,
    p_amount: input.amount,
    p_method: input.method,
    p_reference: input.reference,
    p_paid_on: input.paidOn,
    p_actor: actor.id,
  });
}

/* ------------------------------------------------------------------ */
/* Referrals                                                           */
/* ------------------------------------------------------------------ */

export type ReferralSettings = {
  enabled: boolean;
  /** For the code's owner, per person brought: depends on the pack that person bought. */
  rewards: Record<Plan, number>;
  /** The most these rewards can add up to on one pack. */
  maxDiscount: number;
  newClientDiscount: number;
  maxReferrals: number;
  scope: "client" | "global";
};

async function referralSettings(): Promise<ReferralSettings> {
  const { data, error } = await db().from("referral_settings").select("*").limit(1).maybeSingle();
  if (error) fail(error);
  const s = (data ?? {}) as Row;
  return {
    enabled: s.enabled !== false,
    rewards: {
      standard: (s.reward_standard as number) ?? 5000,
      gold: (s.reward_gold as number) ?? 7000,
      premium: (s.reward_premium as number) ?? 10000,
    },
    maxDiscount: (s.max_discount as number) ?? 30000,
    newClientDiscount: (s.new_client_discount as number) ?? 10000,
    maxReferrals: (s.max_referrals as number) ?? 6,
    scope: s.scope === "global" ? "global" : "client",
  };
}

export type ReferralStatus = "pending" | "successful" | "over_limit" | "cancelled";
export type CodeSummary = { code: string; successful: number; pending: number; discount: number; slotsLeft: number; max: number; enabled: boolean };

/** What each successful referral really gives, the maximum applied: referral id -> FCFA. */
const referralGrants = () => rpc<Record<string, number>>("referral_grants", {});

const summary = (code: string, mine: Row[], grants: Record<string, number>, successes: number, s: ReferralSettings): CodeSummary => {
  const won = mine.filter((r) => r.status === "successful");
  return {
    code,
    successful: won.length,
    pending: mine.filter((r) => r.status === "pending").length,
    discount: won.reduce((n, r) => n + (grants[r.id as string] ?? 0), 0),
    slotsLeft: Math.max(0, s.maxReferrals - (s.scope === "global" ? successes : won.length)),
    max: s.maxReferrals,
    enabled: s.enabled,
  };
};

/** The code and discount of every client, for admins: client id -> summary. Empty before the migration. */
export async function codeSummaries(): Promise<Map<string, CodeSummary>> {
  try {
    const [refs, grants, s, clients] = await Promise.all([all("referrals"), referralGrants(), referralSettings(), repo.clients.list()]);
    const successes = refs.filter((r) => r.status === "successful").length;
    return new Map(
      clients.filter((c) => c.referralCode).map((c) => [c.id, summary(c.referralCode!, refs.filter((r) => r.referrer_client_id === c.id), grants, successes, s)]),
    );
  } catch (e) {
    if (e instanceof ServiceError) return new Map();
    throw e;
  }
}

export type MyReferral = {
  code: string;
  newClientDiscount: number;
  /** Null while the database has an older version of packs_budget_referrals: the code works, the amounts are unknown. */
  earned: (CodeSummary & Pick<ReferralSettings, "rewards"> & { maxDiscount: number | null }) | null;
};

/** For the client space: their own code only. Null before the migration, or when referrals are off. */
export async function clientReferral(client: Pick<Client, "id" | "referralCode">): Promise<MyReferral | null> {
  if (!client.referralCode) return null;
  const [codes, s] = await Promise.all([codeSummaries(), referralSettings().catch(() => null)]);
  if (!s?.enabled) return null;
  const mine = codes.get(client.id);
  return {
    code: client.referralCode,
    newClientDiscount: s.newClientDiscount,
    earned: mine ? { ...mine, rewards: s.rewards, maxDiscount: s.scope === "client" ? s.maxDiscount : null } : null,
  };
}

export type ReferralRow = {
  id: string;
  owner: string;
  ownerId: string | null;
  code: string;
  referred: string;
  referredId: string | null;
  status: ReferralStatus;
  reward: number;
  newClientDiscount: number;
  createdAt: string;
};

export async function getReferrals(actor: Coach) {
  assertAdmin(actor);
  const [refs, grants, settings, clients] = await Promise.all([all("referrals"), referralGrants(), referralSettings(), repo.clients.list()]);
  const name = new Map(clients.map((c) => [c.id, `${c.firstName} ${c.lastName}`]));
  const codes = await codeSummaries();
  const won = refs.filter((r) => r.status === "successful");
  return {
    settings,
    rows: refs
      .map(
        (r): ReferralRow => ({
          id: r.id as string,
          owner: name.get(r.referrer_client_id as string) ?? "Client supprimé",
          ownerId: str(r.referrer_client_id),
          code: r.code as string,
          referred: r.referred_name as string,
          referredId: str(r.referred_client_id),
          status: r.status as ReferralStatus,
          reward: grants[r.id as string] ?? 0,
          newClientDiscount: r.new_client_discount as number,
          createdAt: r.created_at as string,
        }),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    owners: [...codes]
      .map(([id, c]) => ({ id, name: name.get(id) ?? "", ...c }))
      .sort((a, b) => b.discount - a.discount || b.pending - a.pending || a.name.localeCompare(b.name, "fr")),
    successful: won.length,
    pending: refs.filter((r) => r.status === "pending").length,
    granted: won.reduce((n, r) => n + (grants[r.id as string] ?? 0), 0),
  };
}

export async function saveReferralSettings(actor: Coach, s: ReferralSettings) {
  assertAdmin(actor);
  await rpc("save_referral_settings", {
    p_actor: actor.id,
    p: {
      enabled: s.enabled,
      reward_standard: s.rewards.standard,
      reward_gold: s.rewards.gold,
      reward_premium: s.rewards.premium,
      max_discount: s.maxDiscount,
      new_client_discount: s.newClientDiscount,
      max_referrals: s.maxReferrals,
      scope: s.scope,
    },
  });
}

/** Payments of one client, newest first (admins). */
export async function clientPayments(actor: Coach, clientId: string) {
  assertAdmin(actor);
  const { data, error } = await db().from("payments").select("*").eq("client_id", clientId).order("created_at", { ascending: false });
  if (error) {
    // Before the migration the client file still opens.
    if (["42P01", "PGRST205"].includes(error.code)) return [];
    fail(error);
  }
  return ((data ?? []) as Row[]).map((p) => ({
    id: p.id as string,
    label: p.label as string,
    date: p.status === "paid" ? day(p.paid_on) : day(p.created_at),
    amount: p.amount as number,
    discount: p.discount as number,
    method: str(p.method),
    reference: str(p.reference),
    status: PAYMENT_STATUS[p.status as string],
  }));
}
