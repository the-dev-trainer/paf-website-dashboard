import "server-only";
import { repo } from "../data";
import { formatDate, isISODate, todayISO } from "../domain/dates";
import { packProgress } from "../domain/packs";
import type { Coach, Notification } from "../types";
import { ServiceError } from "./errors";
import { validateFeedback, type FeedbackInput } from "./feedback";
import { clientName, notifyLowRating, notifyThresholdCrossing } from "./notifications";

export type RecordResult = {
  completed: number;
  remaining: number;
  total: number;
  notification: Notification | null;
  /** True when the same confirmation was already processed (double click, retry). */
  duplicate: boolean;
};

/**
 * Records one completed session after explicit confirmation.
 * `requestId` is generated when the confirmation dialog opens; submitting
 * the same id twice records the session only once.
 */
export async function recordSession(
  actor: Coach,
  input: {
    clientId: string;
    packId: string;
    requestId: string;
    performedOn: string;
    feedback: FeedbackInput;
  },
): Promise<RecordResult> {
  if (!input.requestId || input.requestId.length < 8) throw new ServiceError("Demande invalide, rouvrez la confirmation.");
  const feedback = validateFeedback(input.feedback);
  if (!isISODate(input.performedOn)) throw new ServiceError("Date de séance invalide.");
  if (input.performedOn > todayISO()) throw new ServiceError("Une séance ne peut pas être enregistrée dans le futur.");

  return repo.transaction(async (tx) => {
    const client = await tx.clients.get(input.clientId);
    if (!client) throw new ServiceError("Client introuvable.");
    const pack = await tx.packs.get(input.packId);
    if (!pack || pack.clientId !== client.id || pack.status !== "active")
      throw new ServiceError("Ce pack n’est plus le pack actif du client. Actualisez la page.");

    const sessions = await tx.sessions.list({ packId: pack.id });
    const before = packProgress(pack, sessions);

    const existing = await tx.sessions.findByRequestId(input.requestId);
    if (existing) return { ...before, notification: null, duplicate: true };

    if (before.remaining <= 0)
      throw new ServiceError("Ce pack est terminé : toutes les séances ont déjà été effectuées.");
    if (input.performedOn < pack.startDate)
      throw new ServiceError(`La séance ne peut pas précéder le début du pack (${formatDate(pack.startDate)}).`);

    const session = await tx.sessions.create({
      clientId: client.id,
      packId: pack.id,
      coachId: actor.id,
      performedOn: input.performedOn,
      recordedAt: new Date().toISOString(),
      status: "completed",
      voidedAt: null,
      voidReason: null,
      requestId: input.requestId,
      feedbackExperience: feedback.experience,
      feedbackDiscomfort: feedback.discomfort,
      feedbackRating: feedback.rating,
      feedbackRatingByCoach: feedback.rating,
      // The client signs later, from their own space.
      clientSignedAt: null,
      clientChangedFeedback: false,
    });
    const completed = before.completed + 1;
    const remaining = before.remaining - 1;

    await tx.activity.create({
      type: "session_recorded",
      clientId: client.id,
      coachId: actor.id,
      message: `Séance ${completed}/${pack.totalSessions} effectuée par ${clientName(client)} · note saisie : ${feedback.rating}/10, à signer par le client.`,
      createdAt: new Date().toISOString(),
    });
    const notification = await notifyThresholdCrossing(tx, pack, before.remaining, remaining);
    await notifyLowRating(tx, session);
    return { completed, remaining, total: pack.totalSessions, notification, duplicate: false };
  });
}

/**
 * Corrects a session recorded by mistake. The session is kept in the
 * history, marked as cancelled with a reason, and stops counting.
 */
export async function voidSession(actor: Coach, input: { sessionId: string; reason: string }) {
  const reason = input.reason.trim();
  if (reason.length < 3) throw new ServiceError("Indiquez la raison de la correction.");
  if (reason.length > 240) throw new ServiceError("La raison est trop longue (240 caractères maximum).");

  return repo.transaction(async (tx) => {
    const session = await tx.sessions.get(input.sessionId);
    if (!session) throw new ServiceError("Séance introuvable.");
    if (session.status === "voided") throw new ServiceError("Cette séance a déjà été annulée.");
    if (session.clientSignedAt)
      throw new ServiceError("Cette séance a été signée par le client : elle ne peut plus être annulée.");
    const pack = await tx.packs.get(session.packId);
    if (!pack || pack.status !== "active")
      throw new ServiceError("Seules les séances du pack en cours peuvent être corrigées.");
    if (pack.recapClientSignedAt)
      throw new ServiceError("Le client a signé le bilan de ce pack : ses séances ne peuvent plus être corrigées.");
    const client = await tx.clients.get(session.clientId);

    await tx.sessions.update(session.id, { status: "voided", voidedAt: new Date().toISOString(), voidReason: reason });
    await tx.activity.create({
      type: "session_voided",
      clientId: session.clientId,
      coachId: actor.id,
      message: `Séance du ${formatDate(session.performedOn)} annulée pour ${client ? clientName(client) : "un client"} : ${reason}`,
      createdAt: new Date().toISOString(),
    });
    return { clientId: session.clientId };
  });
}
