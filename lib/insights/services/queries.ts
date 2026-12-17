import "server-only";
import { canSeeClient, canSeeConsultations, canSeeFeedback, canSeeNotification } from "../auth/access";
import { repo } from "../data";
import { todayISO } from "../domain/dates";
import { averageRating, awaitsFeedback, coachScores, LOW_RATING_MAX } from "../domain/feedback";
import { isExpired, packProgress, type PackProgress } from "../domain/packs";
import { byDateTime, cancellationAllowance, isUpcoming } from "../domain/bookings";
import { alertMissingFeedback } from "./news";
import { buildRecap, canSignAsCoach, listClientRecaps } from "./recaps";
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

/** The client's first day: their file, first pack or first session, whichever is oldest. */
const memberSince = (client: Client, packs: ClientPack[], sessions: TrainingSession[]) =>
  [client.createdAt.slice(0, 10), ...packs.map((p) => p.startDate), ...sessions.filter((s) => s.status === "completed").map((s) => s.performedOn)]
    .sort()[0];

/** Activity other coaches do not see: ratings, recaps, consultations, coach management. */
const HIDDEN_ACTIVITY = new Set<ActivityEntry["type"]>([
  "feedback_signed",
  "recap_signed",
  "consultation_created",
  "consultation_updated",
  "coach_updated",
]);

/** Activity of one client's page, as `viewer` may see it (no ratings for other coaches). */
export function visibleActivity(viewer: Coach, entries: ActivityEntry[]): ActivityEntry[] {
  if (canSeeFeedback(viewer)) return entries;
  return entries
    .filter((a) => !HIDDEN_ACTIVITY.has(a.type))
    .map((a) => (a.type === "session_recorded" ? { ...a, message: a.message.replace(/\s·\snote.*$/, ".") } : a));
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

/**
 * `viewer`: only the clients this coach may see (all of them for an admin).
 * `mine`: only the clients assigned to `viewer`, even for an admin.
 */
export async function listClientSummaries(
  opts: { q?: string; filter?: ClientFilter; viewer?: Coach; mine?: boolean } = {},
) {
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
    .filter((c) => !opts.viewer || canSeeClient(opts.viewer, c))
    .filter((c) => !opts.mine || !opts.viewer || c.coachId === opts.viewer.id)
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
  const recaps = await listClientRecaps(id);
  // Client's ratings of the coach, over all their counted sessions (every pack).
  const signed = sessions
    .filter((s) => s.status === "completed" && s.clientSignedAt)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn) || b.recordedAt.localeCompare(a.recordedAt));
  const ratings = {
    average: averageRating(signed.map((s) => s.feedbackRating)),
    count: signed.length,
    latest: signed[0]?.feedbackRating ?? null,
    pending: sessions.filter((s) => awaitsFeedback(s, packs.find((p) => p.id === s.packId))).length,
  };
  return {
    ...summary,
    memberSince: memberSince(client, packs, sessions),
    coaches,
    history,
    activity,
    recordedToday,
    archivedPacks,
    upcomingBookings,
    cancellations,
    access,
    ratings,
    recaps,
  };
}

/** How many sessions still wait for this client's feedback. */
export async function countFeedbackToGive(clientId: string) {
  const [packs, sessions] = await Promise.all([repo.packs.listByClient(clientId), repo.sessions.list({ clientId })]);
  return sessions.filter((s) => awaitsFeedback(s, packs.find((p) => p.id === s.packId))).length;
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
  const allBookings = await repo.bookings.list({ clientId });
  const bookings = pack ? allBookings.filter((b) => b.packId === pack.id) : [];
  const done = sessions
    .filter((s) => s.status === "completed" && s.packId === pack?.id)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn));
  return {
    client,
    memberSince: memberSince(client, packs, sessions),
    coach: coach ? { name: coach.name, avatar: coach.avatar } : null,
    pack,
    progress: pack ? packProgress(pack, sessions) : null,
    expired: pack ? isExpired(pack, today) : false,
    sessions: done.map((s) => ({ id: s.id, performedOn: s.performedOn, signed: !!s.clientSignedAt })),
    // Sessions of every pack that wait for the client's feedback, oldest first.
    toGive: sessions
      .filter((s) => awaitsFeedback(s, packs.find((p) => p.id === s.packId)))
      .sort((a, b) => a.performedOn.localeCompare(b.performedOn) || a.recordedAt.localeCompare(b.recordedAt))
      .map((s) => ({ id: s.id, performedOn: s.performedOn })),
    // Feedback already given, newest first.
    given: sessions
      .filter((s) => s.status === "completed" && s.clientSignedAt && s.feedbackRating !== null)
      .sort((a, b) => b.performedOn.localeCompare(a.performedOn) || b.recordedAt.localeCompare(a.recordedAt))
      .map((s) => ({ id: s.id, performedOn: s.performedOn, rating: s.feedbackRating!, experience: s.feedbackExperience, discomfort: s.feedbackDiscomfort })),
    upcoming: bookings.filter((b) => isUpcoming(b, today)).sort(byDateTime),
    cancelled: bookings
      .filter((b) => b.status === "cancelled")
      .sort((a, b) => byDateTime(b, a))
      .map((b) => ({ id: b.id, date: b.date, time: b.time, by: b.cancelledBy })),
    cancellations: pack ? cancellationAllowance(bookings, pack.id) : null,
    packsDone: packs.filter((p) => p.status === "archived").length,
    // Finished packs: recaps to sign, and those already signed.
    recaps: packs
      .map((p) => buildRecap(p, sessions, allBookings))
      .filter((r) => r.status !== "in_progress")
      .sort((a, b) => b.startDate.localeCompare(a.startDate)),
  };
}

export type NotificationView = Notification & { clientName: string };

/** The notifications `viewer` may see: see `canSeeNotification`. */
export async function listNotifications(viewer: Coach): Promise<NotificationView[]> {
  // First, and here: the layout and the page read the list at the same time, and share the answer.
  await alertMissingFeedback();
  const [notifications, clients] = await Promise.all([repo.notifications.list(), repo.clients.list()]);
  return notifications
    .filter((n) => canSeeNotification(viewer, n, clients.find((c) => c.id === n.clientId) ?? null))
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

/**
 * Clients' ratings of each coach, from the sessions the coach recorded. Only
 * the client gives and signs a rating, so a coach cannot rate themselves. The
 * score comes out every ten signed ratings: see `coachScores`.
 */
function rateCoaches(coaches: Coach[], sessions: TrainingSession[], packs: ClientPack[]) {
  const packOf = new Map(packs.map((p) => [p.id, p]));
  return coaches
    .map((coach) => {
      const mine = sessions.filter((s) => s.coachId === coach.id && s.status === "completed");
      const signed = mine.flatMap((s) => (s.clientSignedAt && s.feedbackRating !== null ? [{ id: s.id, rating: s.feedbackRating, signedAt: s.clientSignedAt }] : []));
      const { scores, pending: towardsNext } = coachScores(signed);
      return {
        coach,
        /** Newest first. */
        scores: scores.reverse(),
        towardsNext,
        count: signed.length,
        low: signed.filter((r) => r.rating <= LOW_RATING_MAX).length,
        waiting: mine.filter((s) => awaitsFeedback(s, packOf.get(s.packId))).length,
      };
    })
    .filter((r) => r.coach.active || r.count > 0);
}

/** Every coach's scores (admins only). */
export async function listCoachScores() {
  const [coaches, sessions, packs] = await Promise.all([repo.coaches.list(), repo.sessions.list(), repo.packs.list()]);
  return rateCoaches(coaches, sessions, packs);
}

/** What the overview shows to `viewer`: everything for an admin, their own clients otherwise. */
export async function getOverview(viewer: Coach) {
  const admin = canSeeFeedback(viewer);
  const [summaries, allSessions, consultations, allActivity, coaches, packs] = await Promise.all([
    listClientSummaries({ viewer }),
    repo.sessions.list(),
    canSeeConsultations(viewer) ? listConsultations() : Promise.resolve([]),
    repo.activity.list({ limit: admin ? 8 : 80 }),
    repo.coaches.list(),
    repo.packs.list(),
  ]);
  const today = todayISO();
  const visible = new Set(summaries.map((s) => s.client.id));
  const sessions = allSessions.filter((s) => visible.has(s.clientId));
  const activity = admin ? allActivity : allActivity.filter((a) => a.clientId && visible.has(a.clientId) && !HIDDEN_ACTIVITY.has(a.type)).slice(0, 8);
  // Recaps the client signed and this coach has to sign now.
  const recapsToSign = packs
    .filter((p) => p.recapClientSignedAt && !p.recapCoachSignedAt && visible.has(p.clientId))
    .filter((p) => canSignAsCoach(viewer, { coachId: p.recapCoachId }))
    .map((p) => ({ pack: p, client: summaries.find((s) => s.client.id === p.clientId)!.client }));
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
    // Ratings are for admins only.
    coachRatings: admin ? rateCoaches(coaches, sessions, packs) : null,
    recapsToSign,
  };
}

export const listCoaches = () => repo.coaches.list();
