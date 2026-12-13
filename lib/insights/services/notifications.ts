import "server-only";
import { repo, type InsightsRepository } from "../data";
import { crossedThreshold, packLabel } from "../domain/packs";
import type { Client, ClientPack, NotificationKind } from "../types";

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
  }
}

export const clientName = (c: Pick<Client, "firstName" | "lastName">) => `${c.firstName} ${c.lastName}`;

export async function markNotificationRead(id: string) {
  const n = await repo.notifications.get(id);
  if (n && !n.readAt) await repo.notifications.update(id, { readAt: new Date().toISOString() });
  return n;
}

export async function markAllNotificationsRead() {
  await repo.transaction(async (tx) => {
    const now = new Date().toISOString();
    for (const n of await tx.notifications.list()) if (!n.readAt) await tx.notifications.update(n.id, { readAt: now });
  });
}
