import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { allow } from "@/lib/security/rate-limit";
import { assertAdmin } from "../auth/access";
import { repo } from "../data";
import { formatRelative } from "../domain/dates";
import { MESSAGE_MAX, type ChatMessage, type Conversation } from "../domain/messages";
import type { Client, Coach } from "../types";
import { ServiceError } from "./errors";

/**
 * Messages between the clients and the admins. Each client has one
 * conversation, shared by all the admins; the other coaches have no access.
 * Everything returns null (or zero) before the feedback_alerts_and_messages
 * migration, so the pages can say what is missing.
 */

const table = () => supabaseAdmin().from("client_messages");
const OUTDATED = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);
/** Messages shown in a conversation. */
const SHOWN = 200;

type DbError = { code?: string; message: string };

/** True when the table does not exist yet; throws for any other error. */
function missing(error: DbError | null): boolean {
  if (!error) return false;
  if (OUTDATED.has(error.code ?? "")) return true;
  throw new Error(`Supabase: ${error.message}`);
}

const canReach = (c: Client) => c.status === "active" && c.portalActive && !!c.userId;

async function thread(clientId: string, reader: "client" | "admin"): Promise<ChatMessage[] | null> {
  // Opening the conversation reads what the other side wrote.
  const read = await table()
    .update({ read_at: new Date().toISOString() })
    .eq("client_id", clientId)
    .eq("from_client", reader === "admin")
    .is("read_at", null);
  if (missing(read.error)) return null;
  const [{ data, error }, coaches] = await Promise.all([
    table().select("*").eq("client_id", clientId).order("created_at", { ascending: false }).order("id").limit(SHOWN),
    repo.coaches.list(),
  ]);
  if (missing(error)) return null;
  return (data ?? []).reverse().map((m) => ({
    id: m.id as string,
    fromClient: m.from_client as boolean,
    author: m.from_client ? null : (coaches.find((c) => c.id === m.coach_id)?.name ?? "PAF"),
    body: m.body as string,
    when: formatRelative(m.created_at as string),
  }));
}

async function send(row: { client_id: string; from_client: boolean; coach_id: string | null }, text: string) {
  const body = text.trim();
  if (!body) throw new ServiceError("Écrivez votre message.");
  if (body.length > MESSAGE_MAX) throw new ServiceError(`Un message est limité à ${MESSAGE_MAX} caractères.`);
  const { error } = await table().insert({ ...row, body });
  if (missing(error)) throw new ServiceError("La messagerie n’est pas encore disponible.");
}

/* ------------------------------------------------------------------ */
/* Client space                                                        */
/* ------------------------------------------------------------------ */

export const threadForClient = (client: Client) => thread(client.id, "client");

/** Messages from the admins this client has not read. Never breaks a page. */
export async function unreadForClient(clientId: string): Promise<number> {
  const { data, error } = await table().select("id").eq("client_id", clientId).eq("from_client", false).is("read_at", null).limit(100);
  if (error && !OUTDATED.has(error.code ?? "")) console.error("[messages]", error.message);
  return data?.length ?? 0;
}

export async function sendAsClient(client: Client, text: string) {
  if (!(await allow("message", client.id))) throw new ServiceError("Vous envoyez beaucoup de messages. Réessayez dans quelques minutes.");
  await send({ client_id: client.id, from_client: true, coach_id: null }, text);
}

/* ------------------------------------------------------------------ */
/* Admins                                                              */
/* ------------------------------------------------------------------ */

/** Messages from the clients no admin has read yet. Never breaks a page. */
export async function unreadForAdmins(): Promise<number> {
  const { data, error } = await table().select("id").eq("from_client", true).is("read_at", null).limit(100);
  if (error && !OUTDATED.has(error.code ?? "")) console.error("[messages]", error.message);
  return data?.length ?? 0;
}

type ThreadRow = { client_id: string; body: string; from_client: boolean; created_at: string; unread: number };

/** Every client who can be written to, or who already has messages: latest message first, then by name. */
export async function listConversations(actor: Coach): Promise<Conversation[] | null> {
  assertAdmin(actor);
  const [{ data, error }, clients] = await Promise.all([supabaseAdmin().rpc("message_threads"), repo.clients.list()]);
  if (missing(error)) return null;
  const threads = new Map(((data ?? []) as ThreadRow[]).map((t) => [t.client_id, t]));
  return clients
    .filter((c) => canReach(c) || threads.has(c.id))
    .sort(
      (a, b) =>
        (threads.get(b.id)?.created_at ?? "").localeCompare(threads.get(a.id)?.created_at ?? "") ||
        a.firstName.localeCompare(b.firstName, "fr"),
    )
    .map((c) => {
      const t = threads.get(c.id);
      return {
        clientId: c.id,
        name: `${c.firstName} ${c.lastName}`,
        reachable: canReach(c),
        unread: Number(t?.unread ?? 0),
        last: t ? { body: t.body, fromClient: t.from_client, when: formatRelative(t.created_at) } : null,
      };
    });
}

export async function threadForAdmin(actor: Coach, clientId: string): Promise<ChatMessage[] | null> {
  assertAdmin(actor);
  return thread(clientId, "admin");
}

export async function sendAsAdmin(actor: Coach, clientId: string, text: string) {
  assertAdmin(actor);
  const client = await repo.clients.get(clientId);
  if (!client) throw new ServiceError("Client introuvable.");
  if (!canReach(client)) throw new ServiceError("Ce client n’a pas d’accès actif à son espace : il ne verrait pas votre message.");
  await send({ client_id: client.id, from_client: false, coach_id: actor.id }, text);
}
