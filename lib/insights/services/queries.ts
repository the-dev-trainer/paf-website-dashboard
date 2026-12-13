import "server-only";
import { repo } from "../data";
import { todayISO } from "../domain/dates";
import { isExpired, packProgress, type PackProgress } from "../domain/packs";
import { byDateTime, cancellationAllowance, isUpcoming } from "../domain/bookings";
import type { ActivityEntry, Client, ClientPack, Coach, Consultation, Notification, TrainingSession } from "../types";

export type ClientSummary = {
  client: Client;
  coach: Coach | null;
  pack: ClientPack | null;
  progress: PackProgress | null;
  lastSessionOn: string | null;
  expired: boolean;
};

const fullName = (c: Pick<Client, "firstName" | "lastName">) => `${c.firstName} ${c.lastName}`;
export { fullName };

function summarize(
  client: Client,
  coaches: Coach[],
  packs: ClientPack[],
  sessions: TrainingSession[],
  today: string,
): ClientSummary {
  const pack = packs.find((p) => p.clientId === client.id && p.status === "active") ?? null;
  const own = sessions.filter((s) => s.clientId === client.id && s.status === "completed");
  const last = own.map((s) => s.performedOn).sort().at(-1) ?? null;
  return {
    client,
    coach: coaches.find((c) => c.id === client.coachId) ?? null,
    pack,
    progress: pack ? packProgress(pack, sessions) : null,
    lastSessionOn: last,
    expired: pack ? isExpired(pack, today) : false,
  };
}

export type ClientFilter = "all" | "active" | "inactive" | "alert";

export function matchesFilter({ client, progress }: ClientSummary, filter: ClientFilter): boolean {
  switch (filter) {
    case "active":
      return client.status === "active";
    case "inactive":
      return client.status === "inactive";
    case "alert":
      return client.status === "active" && !!progress && progress.remaining <= 2;
    default:
      return true;
  }
}

export async function listClientSummaries(opts: { q?: string; filter?: ClientFilter } = {}) {
  const [clients, coaches, packs, sessions] = await Promise.all([
    repo.clients.list(),
    repo.coaches.list(),
    repo.packs.list(),
    repo.sessions.list(),
  ]);
  const today = todayISO();
  const q = (opts.q ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();

  return clients
    .map((c) => summarize(c, coaches, packs, sessions, today))
    .filter(({ client }) => !q || norm(fullName(client)).includes(q) || norm(`${client.lastName} ${client.firstName}`).includes(q))
    .filter((s) => matchesFilter(s, opts.filter ?? "all"))
    .sort((a, b) => a.client.lastName.localeCompare(b.client.lastName, "fr"));
}

export async function getClientDetail(id: string) {
  const client = await repo.clients.get(id);
  if (!client) return null;
  const [coaches, packs, sessions, activity] = await Promise.all([
    repo.coaches.list(),
    repo.packs.listByClient(id),
    repo.sessions.list({ clientId: id }),
    repo.activity.list({ clientId: id, limit: 12 }),
  ]);
  const summary = summarize(client, coaches, packs, sessions, todayISO());
  const history = sessions
    .filter((s) => s.packId === summary.pack?.id)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn) || b.recordedAt.localeCompare(a.recordedAt));
  const today = todayISO();
  const recordedToday = history.find((s) => s.status === "completed" && s.performedOn === today) ?? null;
  const archivedPacks = packs
    .filter((p) => p.status === "archived")
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .map((p) => ({ pack: p, progress: packProgress(p, sessions) }));
  const bookings = summary.pack ? await repo.bookings.list({ packId: summary.pack.id }) : [];
  const upcomingBookings = bookings.filter((b) => isUpcoming(b, today)).sort(byDateTime);
  const cancellations = summary.pack ? cancellationAllowance(bookings, summary.pack.id) : null;
  const access = { hasAccount: !!client.userId, active: !!client.userId && client.portalActive };
  return {
    ...summary,
    coaches,
    history,
    activity,
    recordedToday,
    archivedPacks,
    upcomingBookings,
    cancellations,
    access,
  };
}

/** Everything the client space shows, for the signed-in client only. */
export async function getClientSpace(clientId: string) {
  const client = await repo.clients.get(clientId);
  if (!client) return null;
  const [coach, packs, sessions] = await Promise.all([
    repo.coaches.get(client.coachId),
    repo.packs.listByClient(clientId),
    repo.sessions.list({ clientId }),
  ]);
  const today = todayISO();
  const pack = packs.find((p) => p.status === "active") ?? null;
  const bookings = pack ? await repo.bookings.list({ packId: pack.id }) : [];
  const done = sessions
    .filter((s) => s.status === "completed" && s.packId === pack?.id)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn));
  return {
    client,
    coach: coach ? { name: coach.name, avatar: coach.avatar } : null,
    pack,
    progress: pack ? packProgress(pack, sessions) : null,
    expired: pack ? isExpired(pack, today) : false,
    sessions: done.map((s) => ({ id: s.id, performedOn: s.performedOn })),
    upcoming: bookings.filter((b) => isUpcoming(b, today)).sort(byDateTime),
    cancelled: bookings
      .filter((b) => b.status === "cancelled")
      .sort((a, b) => byDateTime(b, a))
      .map((b) => ({ id: b.id, date: b.date, time: b.time, by: b.cancelledBy })),
    cancellations: pack ? cancellationAllowance(bookings, pack.id) : null,
    packsDone: packs.filter((p) => p.status === "archived").length,
  };
}

export type NotificationView = Notification & { clientName: string };

export async function listNotifications(): Promise<NotificationView[]> {
  const [notifications, clients] = await Promise.all([repo.notifications.list(), repo.clients.list()]);
  return notifications
    .map((n) => {
      const c = clients.find((x) => x.id === n.clientId);
      return { ...n, clientName: c ? fullName(c) : "Client supprimé" };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function unreadCount() {
  return (await repo.notifications.list()).filter((n) => !n.readAt).length;
}

export type ConsultationView = Consultation & { professional: Coach | null };

export async function listConsultations(): Promise<ConsultationView[]> {
  const [consultations, coaches] = await Promise.all([repo.consultations.list(), repo.coaches.list()]);
  return consultations
    .map((c) => ({ ...c, professional: coaches.find((p) => p.id === c.professionalId) ?? null }))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
}

export async function getOverview() {
  const [summaries, sessions, consultations, activity] = await Promise.all([
    listClientSummaries(),
    repo.sessions.list(),
    listConsultations(),
    repo.activity.list({ limit: 8 }),
  ]);
  const today = todayISO();
  const active = summaries.filter((s) => s.client.status === "active");
  const withPack = active.filter((s) => s.progress && s.progress.remaining > 0);
  const upcoming = consultations.filter((c) => c.status === "scheduled" && c.date >= today);

  return {
    stats: {
      activeClients: active.length,
      totalClients: summaries.length,
      activePacks: withPack.length,
      sessionsToday: sessions.filter((s) => s.status === "completed" && s.performedOn === today).length,
      remainingSessions: withPack.reduce((n, s) => n + (s.progress?.remaining ?? 0), 0),
      endingSoon: active.filter((s) => s.progress && s.progress.remaining > 0 && s.progress.remaining <= 2).length,
      packsCompleted: active.filter((s) => s.progress && s.progress.remaining === 0).length,
      upcomingConsultations: upcoming.length,
    },
    watchlist: active
      .filter((s) => s.progress && s.progress.remaining <= 2)
      .sort((a, b) => a.progress!.remaining - b.progress!.remaining),
    upcoming: upcoming.slice(0, 5),
    activity: activity as ActivityEntry[],
  };
}

export const listCoaches = () => repo.coaches.list();
