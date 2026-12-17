import "server-only";
import { repo, type InsightsRepository } from "../data";
import { LOW_RATING_MAX } from "../domain/feedback";
import { crossedThreshold, packLabel } from "../domain/packs";
import type { Client, ClientPack, NotificationKind, TrainingSession } from "../types";

/**
 * Creates the alert for a pack whose remaining count just went from
 * `before` to `after`, if it landed on 2, 1 or 0. The dedupe key
 * (pack + threshold) guarantees one notification per crossing, however
 * often pages refresh or a session is corrected and recorded again.
 */
export async function notifyThresholdCrossing(
  tx: InsightsRepository,
  pack: ClientPack,
  before: number,
  after: number,
) {
  const kind = crossedThreshold(before, after);
  if (!kind) return null;
  const dedupeKey = `${pack.id}:${after}`;
  if (await tx.notifications.findByDedupeKey(dedupeKey)) return null;
  return tx.notifications.create({
    kind,
    clientId: pack.clientId,
    packId: pack.id,
    remaining: after,
    total: pack.totalSessions,
    dedupeKey,
    createdAt: new Date().toISOString(),
    readAt: null,
  });
}

/** Alerts the coaches when a client rates their coach 5/10 or below. One per session. */
export async function notifyLowRating(tx: InsightsRepository, session: TrainingSession) {
  const rating = session.feedbackRating;
  if (rating === null || rating > LOW_RATING_MAX) return null;
  const dedupeKey = `rating:${session.id}`;
  if (await tx.notifications.findByDedupeKey(dedupeKey)) return null;
  return tx.notifications.create({
    kind: "low_rating",
    clientId: session.clientId,
    packId: session.packId,
    remaining: rating,
    total: 10,
    dedupeKey,
    createdAt: new Date().toISOString(),
    readAt: null,
  });
}

/** Human message shown in the bell, the notifications page and toasts. */
export function notificationMessage(
  n: { kind: NotificationKind; remaining: number; total: number },
  name: string,
): { title: string; body: string } {
  const pack = packLabel(n.total).toLowerCase();
  switch (n.kind) {
    case "pack_warning":
      return { title: "Plus que 2 séances", body: `Attention : ${name} n’a plus que 2 séances restantes sur son ${pack}.` };
    case "pack_urgent":
      return { title: "Dernière séance", body: `Urgent : il ne reste qu’une seule séance à ${name} sur son ${pack}.` };
    case "pack_completed":
      return { title: "Pack terminé", body: `${name} a utilisé toutes les séances de son ${pack}. Pensez au renouvellement.` };
    case "booking_cancelled":
      // For this kind, `remaining` holds the cancellations the client has left on the pack.
      return {
        title: "Séance annulée",
        body:
          n.remaining > 0
            ? `${name} a annulé une séance planifiée. Il lui reste ${n.remaining} annulation possible.`
            : `${name} a annulé une séance planifiée et n’a plus d’annulation possible sur ce pack.`,
      };
    case "low_rating":
      // For this kind, `remaining` holds the rating out of `total` (10).
      return {
        title: "Note basse",
        body: `${name} a noté sa séance ${n.remaining}/${n.total}. Lisez son retour et prenez le temps d’en discuter ensemble.`,
      };
    case "feedback_missing":
      return {
        title: "Avis manquants",
        body: `${name} n’a pas donné son avis sur ses 2 dernières séances. Pensez à lui en parler.`,
      };
    case "recap_to_sign":
      return {
        title: "Bilan à signer",
        body: `${name} a signé le bilan de son ${pack}. À son coach de le signer à son tour.`,
      };
  }
}

export const clientName = (c: Pick<Client, "firstName" | "lastName">) => `${c.firstName} ${c.lastName}`;

export async function markNotificationRead(id: string) {
  const n = await repo.notifications.get(id);
  if (n && !n.readAt) await repo.notifications.update(id, { readAt: new Date().toISOString() });
  return n;
}

/** Marks as read the unread notifications among `ids` (those the coach can see). */
export async function markAllNotificationsRead(ids: Set<string>) {
  await repo.transaction(async (tx) => {
    const now = new Date().toISOString();
    for (const n of await tx.notifications.list())
      if (!n.readAt && ids.has(n.id)) await tx.notifications.update(n.id, { readAt: now });
  });
}
