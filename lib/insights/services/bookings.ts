import "server-only";
import { repo } from "../data";
import { cancellationAllowance, isTime, isUpcoming } from "../domain/bookings";
import { formatDate, isISODate, todayISO } from "../domain/dates";
import { packProgress } from "../domain/packs";
import type { Client, Coach } from "../types";
import { ServiceError } from "./errors";
import { clientName } from "./notifications";

/** A coach plans a session for a client on their active pack. */
export async function scheduleBooking(actor: Coach, input: { clientId: string; date: string; time: string }) {
  if (!isISODate(input.date)) throw new ServiceError("Date invalide.");
  if (!isTime(input.time)) throw new ServiceError("Heure invalide.");
  const today = todayISO();
  if (input.date < today) throw new ServiceError("Une séance ne peut pas être planifiée dans le passé.");

  return repo.transaction(async (tx) => {
    const client = await tx.clients.get(input.clientId);
    if (!client) throw new ServiceError("Client introuvable.");
    const pack = (await tx.packs.listByClient(client.id)).find((p) => p.status === "active");
    if (!pack) throw new ServiceError("Ce client n’a pas de pack en cours.");

    const progress = packProgress(pack, await tx.sessions.list({ packId: pack.id }));
    const bookings = await tx.bookings.list({ packId: pack.id });
    const upcoming = bookings.filter((b) => isUpcoming(b, today));
    if (upcoming.length >= progress.remaining)
      throw new ServiceError(
        progress.remaining === 0
          ? "Le pack est terminé : renouvelez-le avant de planifier une séance."
          : `Toutes les séances restantes (${progress.remaining}) sont déjà planifiées.`,
      );
    if (upcoming.some((b) => b.date === input.date && b.time === input.time))
      throw new ServiceError("Une séance est déjà planifiée à ce moment.");

    const now = new Date().toISOString();
    const booking = await tx.bookings.create({
      clientId: client.id,
      packId: pack.id,
      coachId: actor.id,
      date: input.date,
      time: input.time,
      status: "scheduled",
      cancelledAt: null,
      cancelledBy: null,
      createdAt: now,
      updatedAt: now,
    });
    await tx.activity.create({
      type: "booking_created",
      clientId: client.id,
      coachId: actor.id,
      message: `Séance planifiée le ${formatDate(input.date)} à ${input.time} pour ${clientName(client)}.`,
      createdAt: now,
    });
    return booking;
  });
}

/** A coach cancels a planned session: it never counts against the client's limit. */
export async function cancelBookingAsCoach(actor: Coach, bookingId: string) {
  return repo.transaction(async (tx) => {
    const booking = await tx.bookings.get(bookingId);
    if (!booking) throw new ServiceError("Séance introuvable.");
    if (booking.status === "cancelled") throw new ServiceError("Cette séance est déjà annulée.");
    const client = await tx.clients.get(booking.clientId);
    const now = new Date().toISOString();
    await tx.bookings.update(booking.id, { status: "cancelled", cancelledAt: now, cancelledBy: "coach" });
    await tx.activity.create({
      type: "booking_cancelled",
      clientId: booking.clientId,
      coachId: actor.id,
      message: `Séance du ${formatDate(booking.date)} annulée par le coach${client ? ` pour ${clientName(client)}` : ""}.`,
      createdAt: now,
    });
    return { clientId: booking.clientId };
  });
}

export type ClientCancelResult = { left: number; locked: boolean };

/**
 * A client cancels one of their own upcoming sessions. Each pack allows
 * MAX_CLIENT_CANCELLATIONS; after that the client has to contact their coach.
 * The coach is notified of every cancellation.
 */
export async function cancelBookingAsClient(client: Client, bookingId: string): Promise<ClientCancelResult> {
  return repo.transaction(async (tx) => {
    const booking = await tx.bookings.get(bookingId);
    // Same message whether it does not exist or belongs to someone else.
    if (!booking || booking.clientId !== client.id) throw new ServiceError("Séance introuvable.");
    if (booking.status === "cancelled") throw new ServiceError("Cette séance est déjà annulée.");
    if (!isUpcoming(booking, todayISO())) throw new ServiceError("Cette séance est passée, elle ne peut plus être annulée.");

    const pack = await tx.packs.get(booking.packId);
    if (!pack || pack.status !== "active") throw new ServiceError("Cette séance ne fait plus partie de votre pack en cours.");

    const before = cancellationAllowance(await tx.bookings.list({ packId: pack.id }), pack.id);
    if (before.locked)
      throw new ServiceError(
        `Vous avez déjà annulé ${before.max} séances sur ce pack : vous ne pouvez plus annuler. Contactez votre coach si besoin.`,
      );

    const now = new Date().toISOString();
    await tx.bookings.update(booking.id, { status: "cancelled", cancelledAt: now, cancelledBy: "client" });
    const left = before.left - 1;

    await tx.activity.create({
      type: "booking_cancelled",
      clientId: client.id,
      coachId: booking.coachId,
      message: `${clientName(client)} a annulé sa séance du ${formatDate(booking.date)} à ${booking.time} (${before.used + 1}/${before.max} annulations).`,
      createdAt: now,
    });
    await tx.notifications.create({
      kind: "booking_cancelled",
      clientId: client.id,
      packId: pack.id,
      remaining: left,
      total: pack.totalSessions,
      dedupeKey: `cancel:${booking.id}`,
      createdAt: now,
      readAt: null,
    });
    return { left, locked: left === 0 };
  });
}
