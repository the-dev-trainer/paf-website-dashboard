import "server-only";
import { canSeeClient } from "../auth/access";
import { repo } from "../data";
import { OFFLINE_MS, presenceState, type PresenceMap, type PresenceState } from "../domain/presence";
import type { ActivityEntry, Client, Coach, Presence, UserEvent } from "../types";

/**
 * Who is connected, and what they did lately. Every open page of the
 * dashboard and of the client space sends a signal each minute
 * (components/insights/Presence.tsx). Nothing here may break a page: if the
 * tables are missing (migration not run yet), there are simply no dots.
 */

export type Person = { id: string; kind: Presence["kind"] };

const EVENTS_KEPT_DAYS = 30;

async function quietly<T>(what: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[presence] ${what}:`, e instanceof Error ? e.message : e);
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Signals                                                             */
/* ------------------------------------------------------------------ */

const PAGES: [RegExp, string][] = [
  [/^\/insights$/, "Vue d’ensemble"],
  [/^\/insights\/clients$/, "Liste des clients"],
  [/^\/insights\/clients\/nouveau$/, "Nouveau client"],
  [/^\/insights\/consultations$/, "Consultations"],
  [/^\/insights\/inscriptions/, "Inscriptions"],
  [/^\/insights\/budget/, "Budget"],
  [/^\/insights\/parrainage/, "Parrainage"],
  [/^\/insights\/programmes/, "Programmes en ligne"],
  [/^\/insights\/ebooks/, "E-books"],
  [/^\/insights\/coachs/, "Coachs"],
  [/^\/insights\/connexions/, "Connexions"],
  [/^\/insights\/notifications/, "Notifications"],
  [/^\/insights\/parametres/, "Paramètres"],
  [/^\/insights\/messages/, "Messages"],
  [/^\/espace-client$/, "Mon espace"],
  [/^\/espace-client\/messages$/, "Messages"],
  [/^\/espace-client\/avis$/, "Mes avis"],
  [/^\/espace-client\/parrainage$/, "Mon parrainage"],
  [/^\/espace-client\/profil$/, "Mon profil"],
  [/^\/espace-client\/parametres$/, "Paramètres"],
];

/** A page in plain words. The path comes from the browser: only known pages get a name. */
async function pageLabel(path: string): Promise<string | null> {
  const known = PAGES.find(([re]) => re.test(path));
  if (known) return known[1];
  const [, section, id, rest] = path.match(/^\/insights\/(clients|consultations)\/([0-9a-f-]{36})(\/.*)?$/i) ?? [];
  if (section === "clients") {
    const c = await repo.clients.get(id);
    return c && `${rest === "/modifier" ? "Modification de la fiche" : "Fiche"} de ${c.firstName} ${c.lastName}`;
  }
  if (section === "consultations") {
    const c = await repo.consultations.get(id);
    return c && `${rest === "/compte-rendu" ? "Compte rendu" : "Dossier"} de ${c.clientName}`;
  }
  return null;
}

/** Records the signal of an open page. `active`: the person did something since the last one. */
export async function recordBeat(who: Person, beat: { active: boolean; path: string }) {
  await quietly("beat", async () => {
    const now = new Date().toISOString();
    const before = await repo.presence.get(who.id);
    const back = !before || !!before.signedOutAt || Date.now() - Date.parse(before.lastSeenAt) > OFFLINE_MS;
    // A page left open in another tab does not count as the page being read.
    const page = beat.active ? await pageLabel(beat.path) : null;
    await repo.presence.save({
      ...who,
      lastSeenAt: now,
      signedOutAt: null,
      ...(beat.active ? { lastActiveAt: now } : {}),
      ...(page ? { page } : {}),
    });
    const event = (type: UserEvent["type"], message: string) =>
      repo.events.create({ personId: who.id, kind: who.kind, type, message, createdAt: new Date().toISOString() });
    if (back) await event("login", "Connexion");
    if (page && (back || page !== before.page)) await event("page", `Page ouverte : ${page}`);
    // Now and then, forget old events.
    if (Math.random() < 0.01) await repo.events.deleteBefore(new Date(Date.now() - EVENTS_KEPT_DAYS * 86_400_000).toISOString());
  });
}

/** "Se déconnecter": offline right away, without waiting for the signals to stop. */
export async function recordSignOut(who: Person) {
  await quietly("sign out", async () => {
    const now = new Date().toISOString();
    await repo.presence.save({ ...who, signedOutAt: now });
    await repo.events.create({ personId: who.id, kind: who.kind, type: "logout", message: "Déconnexion", createdAt: now });
  });
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

/** Who is online or idle, among the people `viewer` may see. Null if unavailable. */
export async function presenceFor(viewer: Coach): Promise<PresenceMap | null> {
  return quietly("read", async () => {
    const [rows, clients] = await Promise.all([repo.presence.list(), viewer.isAdmin ? null : repo.clients.list()]);
    const own = clients && new Set(clients.filter((c) => canSeeClient(viewer, c)).map((c) => c.id));
    const map: PresenceMap = {};
    for (const p of rows) {
      if (own && p.id !== viewer.id && !own.has(p.id)) continue;
      const state = presenceState(p);
      if (state !== "offline") map[p.id] = state;
    }
    return map;
  });
}

/**
 * The activity log names the coach concerned, even for what the client did
 * from their own space: these are the client's actions.
 */
const byClient = (a: ActivityEntry) =>
  a.type === "feedback_signed" ||
  (a.type === "booking_cancelled" && a.message.includes(" a annulé sa séance ")) ||
  (a.type === "recap_signed" && a.message.includes(" a signé le bilan de son "));

export type Connection = {
  id: string;
  kind: Presence["kind"];
  name: string;
  avatar: string | null;
  state: PresenceState;
  page: string | null;
  lastSeenAt: string | null;
  recent: { id: string; message: string; createdAt: string }[];
};

/** Every active coach, and every client with an account, with their latest actions (admins only). */
export async function listConnections(): Promise<{ coaches: Connection[]; clients: Connection[]; available: boolean }> {
  const [coaches, clients, activity, rows, events] = await Promise.all([
    repo.coaches.list(),
    repo.clients.list(),
    repo.activity.list({ limit: 300 }),
    quietly("list", () => repo.presence.list()),
    quietly("events", () => repo.events.list(500)),
  ]);
  const recent = new Map<string, Connection["recent"]>();
  const add = (person: string | null, entry: Connection["recent"][number]) => {
    if (person) recent.set(person, [...(recent.get(person) ?? []), entry]);
  };
  // Birthday sessions are added by the system, not by the coach named.
  for (const a of activity) if (a.type !== "birthday_gift") add(byClient(a) ? a.clientId : a.coachId, a);
  for (const e of events ?? []) add(e.personId, e);

  const view = (kind: Presence["kind"], p: Coach | Client): Connection => {
    const row = rows?.find((r) => r.id === p.id) ?? null;
    return {
      id: p.id,
      kind,
      name: "name" in p ? p.name : `${p.firstName} ${p.lastName}`,
      avatar: "avatar" in p ? p.avatar : null,
      state: presenceState(row),
      page: row?.page ?? null,
      lastSeenAt: row?.lastSeenAt ?? null,
      recent: (recent.get(p.id) ?? [])
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 12)
        .map(({ id, message, createdAt }) => ({ id, message, createdAt })),
    };
  };
  const RANK: Record<PresenceState, number> = { online: 0, idle: 1, offline: 2 };
  const order = (a: Connection, b: Connection) =>
    RANK[a.state] - RANK[b.state] || (b.lastSeenAt ?? "").localeCompare(a.lastSeenAt ?? "") || a.name.localeCompare(b.name, "fr");
  return {
    coaches: coaches.filter((c) => c.active).map((c) => view("coach", c)).sort(order),
    clients: clients.filter((c) => c.userId).map((c) => view("client", c)).sort(order),
    available: rows !== null,
  };
}
