import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createAccount } from "@/lib/auth/create-account";
import { all, one, rpc } from "@/lib/finance/service";
import type { FinanceMethod } from "@/lib/finance/model";
import { assertAdmin } from "@/lib/insights/auth/access";
import { getAuthUser } from "@/lib/insights/auth/dal";
import { todayISO } from "@/lib/insights/domain/dates";
import { ServiceError } from "@/lib/insights/services/errors";
import type { Coach } from "@/lib/insights/types";
import { pafInbox, sendMailQuietly } from "@/lib/mail";
import { formatPrice, site } from "@/lib/site";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { COMMISSION, type CollaboratorClientStatus, type CollaboratorStatus } from "./model";

/**
 * Collaborators, server side: Supabase Auth users with the role "collaborator"
 * and a `collaborators` row. They only ever see their own code and earnings.
 *
 * Commissions are decided by the database (20261218150000_collaborators), when
 * an admin verifies the payment of a registration made with the code.
 */

const db = () => supabaseAdmin();
type Row = Record<string, unknown>;
const SIGNATURE = "L’équipe Peak Athletic Force";
const SPACE = `${site.url}/espace-collaborateur`;

export type Collaborator = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  code: string;
  status: CollaboratorStatus;
  createdAt: string;
};

const collaborator = (r: Row): Collaborator => ({
  id: r.id as string,
  firstName: r.first_name as string,
  lastName: r.last_name as string,
  phone: r.phone as string,
  email: r.email as string,
  code: r.promo_code as string,
  status: r.status as CollaboratorStatus,
  createdAt: r.created_at as string,
});
const fullName = (r: Row) => `${r.first_name} ${r.last_name}`;

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

export async function collaboratorByUserId(userId: string): Promise<Collaborator | null> {
  const r = await one("collaborators", "user_id", userId);
  return r ? collaborator(r) : null;
}

/** For the pages and actions of the collaborator space. A blocked one still sees what they earned. */
export const requireCollaborator = cache(async (): Promise<Collaborator> => {
  const user = await getAuthUser();
  if (!user) redirect("/espace-collaborateur/connexion");
  const c = await collaboratorByUserId(user.id);
  if (!c) redirect("/espace-collaborateur/connexion?refus=1");
  return c;
});

export type CollaboratorSignUp = { firstName: string; lastName: string; phone: string; email: string; password: string };

/** Creates the account and its promo code. The code only works once an admin has accepted the person. */
export async function signUpCollaborator(input: CollaboratorSignUp) {
  if (await one("collaborators", "email", input.email))
    throw new ServiceError("Un compte collaborateur existe déjà avec cette adresse e-mail : connectez-vous pour continuer.");
  await createAccount({ ...input, role: "collaborator" }, async (userId) => {
    const { error } = await db()
      .from("collaborators")
      .insert({ user_id: userId, first_name: input.firstName, last_name: input.lastName, phone: input.phone, email: input.email });
    if (error) throw new Error(`Supabase: ${error.message}`);
  });
  await Promise.all([
    sendMailQuietly({
      to: input.email,
      subject: "Votre demande de collaboration avec PAF",
      text: [
        `Bonjour ${input.firstName},`,
        "Votre code promo est créé. Il fonctionnera dès que notre équipe aura validé votre demande : vous recevrez un e-mail.",
        `Votre espace : ${SPACE}`,
        SIGNATURE,
      ].join("\n\n"),
    }),
    sendMailQuietly({
      to: pafInbox(),
      subject: `Collaborateur à valider : ${input.firstName} ${input.lastName}`,
      text: [
        `${input.firstName} ${input.lastName} souhaite devenir collaborateur.`,
        `Téléphone : ${input.phone}\nE-mail : ${input.email}`,
        `Acceptez ou refusez dans PAF Insights : ${site.url}/insights/collaborateurs`,
      ].join("\n\n"),
    }),
  ]);
}

/* ------------------------------------------------------------------ */
/* Earnings                                                            */
/* ------------------------------------------------------------------ */

export type Earnings = {
  /** This calendar month, against the monthly maximum. */
  month: number;
  earned: number;
  paid: number;
  /** Earned and not paid out yet. Below zero: paid out too much, taken off the next commissions. */
  due: number;
  successful: number;
  pending: number;
};

/** `brought` and `payouts`: the rows of one collaborator. */
function earnings(brought: Row[], payouts: Row[]): Earnings {
  const won = brought.filter((b) => b.status === "earned");
  const sum = (rows: Row[], key: string) => rows.reduce((n, r) => n + (r[key] as number), 0);
  const month = todayISO().slice(0, 7);
  const earned = sum(won, "commission");
  const paid = sum(payouts, "amount");
  return {
    month: sum(won.filter((b) => new Date(b.decided_at as string).toISOString().startsWith(month)), "commission"),
    earned,
    paid,
    due: earned - paid,
    successful: brought.filter((b) => b.status === "earned" || b.status === "over_limit").length,
    pending: brought.filter((b) => b.status === "pending").length,
  };
}

async function rowsOf(table: string, id: string): Promise<Row[]> {
  const { data, error } = await db().from(table).select("*").eq("collaborator_id", id).order("created_at", { ascending: false });
  if (error) throw new Error(`Supabase: ${error.message}`);
  return (data ?? []) as Row[];
}

/** Everything a collaborator sees. Of the people they brought: first name and initial only. */
export const getCollaboratorSpace = cache(async (id: string) => {
  const [brought, expenses] = await Promise.all([rowsOf("collaborator_clients", id), rowsOf("expenses", id)]);
  const payouts = expenses.filter((e) => !e.deleted_at);
  return {
    earnings: earnings(brought, payouts),
    clients: brought.map((b) => ({
      id: b.id as string,
      name: `${b.first_name} ${String(b.last_name).charAt(0).toUpperCase()}.`,
      date: b.created_at as string,
      status: b.status as CollaboratorClientStatus,
      commission: b.commission as number,
    })),
    payouts: payouts.map((e) => ({ id: e.id as string, date: String(e.spent_on).slice(0, 10), amount: e.amount as number, method: e.method as FinanceMethod })),
  };
});

/* ------------------------------------------------------------------ */
/* Admins                                                              */
/* ------------------------------------------------------------------ */

export async function listCollaborators(actor: Coach) {
  assertAdmin(actor);
  const [people, brought, expenses] = await Promise.all([all("collaborators"), all("collaborator_clients"), all("expenses")]);
  const order: Record<CollaboratorStatus, number> = { pending: 0, active: 1, blocked: 2 };
  return {
    people: people
      .map((r) => ({
        ...collaborator(r),
        ...earnings(
          brought.filter((b) => b.collaborator_id === r.id),
          expenses.filter((e) => e.collaborator_id === r.id && !e.deleted_at),
        ),
      }))
      .sort((a, b) => order[a.status] - order[b.status] || b.due - a.due || b.createdAt.localeCompare(a.createdAt)),
    clients: brought
      .map((b) => ({
        id: b.id as string,
        name: fullName(b),
        by: fullName(people.find((p) => p.id === b.collaborator_id) ?? {}),
        createdAt: b.created_at as string,
        status: b.status as CollaboratorClientStatus,
        commission: b.commission as number,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

/** How many wait for an admin. Never breaks the menu: 0 before the migration. */
export async function collaboratorsToDecide(): Promise<number> {
  const { data } = await db().from("collaborators").select("id").eq("status", "pending");
  return data?.length ?? 0;
}

export async function decideCollaborator(actor: Coach, id: string, active: boolean) {
  assertAdmin(actor);
  await rpc("decide_collaborator", { p_id: id, p_active: active, p_actor: actor.id });
  const r = await one("collaborators", "id", id);
  // Stopping a code is said in the space; the good news also goes by e-mail.
  if (!r || !active) return;
  await sendMailQuietly({
    to: r.email as string,
    subject: "Votre code promo PAF est actif",
    text: [
      `Bonjour ${r.first_name},`,
      `Votre code promo ${r.promo_code} est actif. Vous gagnez ${formatPrice(COMMISSION)} pour chaque nouveau client inscrit sur le site avec ce code, une fois son paiement vérifié.`,
      `Votre lien à partager : ${site.url}/inscription?code=${r.promo_code}`,
      `Votre espace : ${SPACE}`,
      SIGNATURE,
    ].join("\n\n"),
  });
}

export type Payout = { id: string; amount: number; method: FinanceMethod; paidOn: string; requestId: string };

/** Records that an admin sent everything due. It becomes an expense of the budget. */
export async function payCollaborator(actor: Coach, p: Payout) {
  assertAdmin(actor);
  if (p.paidOn > todayISO()) throw new ServiceError("La date du paiement ne peut pas être dans le futur.");
  await rpc("pay_collaborator", { p_id: p.id, p_amount: p.amount, p_method: p.method, p_paid_on: p.paidOn, p_request: p.requestId, p_actor: actor.id });
}
