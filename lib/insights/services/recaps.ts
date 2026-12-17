import "server-only";
import { repo } from "../data";
import { averageRating, awaitsFeedback } from "../domain/feedback";
import { boughtSessions, packLabel, packProgress } from "../domain/packs";
import type { Booking, Client, ClientPack, Coach, TrainingSession } from "../types";
import { ServiceError } from "./errors";
import { clientName } from "./notifications";

/**
 * End-of-pack recap. When every session of a pack is done, the client signs
 * the recap of their pack from their space, then the coach who follows them
 * signs it too. Once the client has signed, the pack is final (enforced by
 * the database: `pack_recap_signed`).
 */

export type RecapSession = {
  id: string;
  number: number;
  performedOn: string;
  rating: number | null;
  experience: string | null;
  discomfort: string | null;
  /** The client signed this session's feedback. */
  signed: boolean;
  /** Their feedback is still expected. */
  waiting: boolean;
};

export type PackRecap = {
  packId: string;
  clientId: string;
  label: string;
  total: number;
  completed: number;
  startDate: string;
  firstOn: string | null;
  lastOn: string | null;
  sessions: RecapSession[];
  /** Average of the ratings the client signed. */
  average: number | null;
  clientCancellations: number;
  /** Sessions the client still has to review before signing the recap. */
  feedbackToSign: number;
  clientSignedAt: string | null;
  coachId: string | null;
  coachSignedAt: string | null;
  status: RecapStatus;
};

/**
 *   in_progress   sessions remain: no recap yet
 *   client        waiting for the client's signature
 *   coach         the client signed, waiting for the coach
 *   done          signed by both
 */
export type RecapStatus = "in_progress" | "client" | "coach" | "done";

export function buildRecap(pack: ClientPack, sessions: TrainingSession[], bookings: Booking[]): PackRecap {
  const progress = packProgress(pack, sessions);
  const done = sessions
    .filter((s) => s.packId === pack.id && s.status === "completed")
    .sort((a, b) => a.performedOn.localeCompare(b.performedOn) || a.recordedAt.localeCompare(b.recordedAt));
  const status: RecapStatus =
    progress.remaining > 0 && !pack.recapClientSignedAt
      ? "in_progress"
      : !pack.recapClientSignedAt
        ? "client"
        : !pack.recapCoachSignedAt
          ? "coach"
          : "done";
  return {
    packId: pack.id,
    clientId: pack.clientId,
    label: packLabel(boughtSessions(pack)),
    total: pack.totalSessions,
    completed: progress.completed,
    startDate: pack.startDate,
    firstOn: done[0]?.performedOn ?? null,
    lastOn: done.at(-1)?.performedOn ?? null,
    sessions: done.map((s, i) => ({
      id: s.id,
      number: i + 1,
      performedOn: s.performedOn,
      rating: s.clientSignedAt ? s.feedbackRating : null,
      experience: s.clientSignedAt ? s.feedbackExperience : null,
      discomfort: s.clientSignedAt ? s.feedbackDiscomfort : null,
      signed: !!s.clientSignedAt,
      waiting: awaitsFeedback(s, pack),
    })),
    average: averageRating(done.filter((s) => s.clientSignedAt).map((s) => s.feedbackRating)),
    clientCancellations: bookings.filter((b) => b.packId === pack.id && b.status === "cancelled" && b.cancelledBy === "client")
      .length,
    feedbackToSign: done.filter((s) => awaitsFeedback(s, pack)).length,
    clientSignedAt: pack.recapClientSignedAt,
    coachId: pack.recapCoachId,
    coachSignedAt: pack.recapCoachSignedAt,
    status,
  };
}

/** The recap of one pack, with what it needs, or null for an unknown pack. */
export async function getRecap(packId: string): Promise<{ recap: PackRecap; pack: ClientPack } | null> {
  const pack = await repo.packs.get(packId);
  if (!pack) return null;
  const [sessions, bookings] = await Promise.all([repo.sessions.list({ packId }), repo.bookings.list({ packId })]);
  return { recap: buildRecap(pack, sessions, bookings), pack };
}

/** Recaps of a client's packs that are finished (whatever their signatures), newest first. */
export async function listClientRecaps(clientId: string): Promise<PackRecap[]> {
  const [packs, sessions, bookings] = await Promise.all([
    repo.packs.listByClient(clientId),
    repo.sessions.list({ clientId }),
    repo.bookings.list({ clientId }),
  ]);
  return packs
    .map((p) => buildRecap(p, sessions, bookings))
    .filter((r) => r.status !== "in_progress")
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** Who signs for the coach: the coach named on the recap, or an admin if there is none. */
export function canSignAsCoach(coach: Coach, recap: Pick<PackRecap, "coachId">) {
  return recap.coachId ? recap.coachId === coach.id : coach.isAdmin;
}

export async function signRecapAsClient(client: Client, packId: string) {
  return repo.transaction(async (tx) => {
    const found = await tx.packs.get(packId);
    // Same message whether it does not exist or belongs to someone else.
    if (!found || found.clientId !== client.id) throw new ServiceError("Bilan introuvable.");
    const recap = buildRecap(
      found,
      await tx.sessions.list({ packId }),
      await tx.bookings.list({ packId }),
    );
    if (recap.status === "in_progress") throw new ServiceError("Votre pack n’est pas encore terminé.");
    if (recap.status !== "client") throw new ServiceError("Vous avez déjà signé ce bilan.");
    if (recap.feedbackToSign > 0)
      throw new ServiceError("Donnez d’abord votre avis sur chacune de vos séances, dans « Mes avis ».");

    const now = new Date().toISOString();
    await tx.packs.update(found.id, { recapClientSignedAt: now, recapCoachId: client.coachId });
    await tx.activity.create({
      type: "recap_signed",
      clientId: client.id,
      coachId: client.coachId,
      message: `${clientName(client)} a signé le bilan de son ${recap.label.toLowerCase()} (${recap.completed} séances).`,
      createdAt: now,
    });
    const dedupeKey = `recap:${found.id}`;
    if (!(await tx.notifications.findByDedupeKey(dedupeKey)))
      await tx.notifications.create({
        kind: "recap_to_sign",
        clientId: client.id,
        packId: found.id,
        remaining: 0,
        total: found.totalSessions,
        dedupeKey,
        createdAt: now,
        readAt: null,
      });
  });
}

export async function signRecapAsCoach(coach: Coach, packId: string) {
  return repo.transaction(async (tx) => {
    const found = await tx.packs.get(packId);
    if (!found) throw new ServiceError("Bilan introuvable.");
    const client = await tx.clients.get(found.clientId);
    if (!client) throw new ServiceError("Bilan introuvable.");
    const recap = buildRecap(found, await tx.sessions.list({ packId }), await tx.bookings.list({ packId }));
    if (recap.status === "in_progress" || recap.status === "client")
      throw new ServiceError("Le client doit signer le bilan en premier, depuis son espace.");
    if (recap.status === "done") throw new ServiceError("Ce bilan est déjà signé.");
    if (!canSignAsCoach(coach, recap)) throw new ServiceError("Seul le coach qui suit ce client peut signer ce bilan.");

    const now = new Date().toISOString();
    await tx.packs.update(found.id, { recapCoachSignedAt: now, recapCoachId: recap.coachId ?? coach.id });
    await tx.activity.create({
      type: "recap_signed",
      clientId: client.id,
      coachId: coach.id,
      message: `${coach.name} a signé le bilan du ${recap.label.toLowerCase()} de ${clientName(client)}.`,
      createdAt: now,
    });
  });
}
