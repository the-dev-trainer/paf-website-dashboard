import "server-only";
import { repo } from "../data";
import { formatDate } from "../domain/dates";
import { FEEDBACK_TEXT_MAX, isRating } from "../domain/feedback";
import type { Client } from "../types";
import { ServiceError } from "./errors";
import { clientName, notifyLowRating } from "./notifications";

export type FeedbackInput = { experience: string; discomfort: string; rating: number };

/** Checks the three answers and returns them trimmed. */
export function validateFeedback(input: FeedbackInput): FeedbackInput {
  const experience = input.experience.trim();
  const discomfort = input.discomfort.trim();
  if (experience.length < 2) throw new ServiceError("Indiquez comment s’est passée la séance.");
  if (discomfort.length < 2) throw new ServiceError("Indiquez ce avec quoi vous n’avez pas été à l’aise (ou « Rien »).");
  if (experience.length > FEEDBACK_TEXT_MAX || discomfort.length > FEEDBACK_TEXT_MAX)
    throw new ServiceError(`Les réponses sont limitées à ${FEEDBACK_TEXT_MAX} caractères.`);
  if (!isRating(input.rating)) throw new ServiceError("La note doit être comprise entre 1 et 10.");
  return { experience, discomfort, rating: input.rating };
}

/**
 * The client gives and signs the feedback of one of their sessions, from their
 * own space. The session is then locked, also by the database
 * (`session_signed`). Nothing a coach may have entered before is kept.
 */
export async function signSessionFeedback(client: Client, input: FeedbackInput & { sessionId: string }) {
  const feedback = validateFeedback(input);

  return repo.transaction(async (tx) => {
    const session = await tx.sessions.get(input.sessionId);
    // Same message whether it does not exist or belongs to someone else.
    if (!session || session.clientId !== client.id) throw new ServiceError("Séance introuvable.");
    if (session.status !== "completed") throw new ServiceError("Cette séance a été annulée par votre coach.");
    if (session.clientSignedAt) throw new ServiceError("Vous avez déjà signé cette séance.");

    const now = new Date().toISOString();
    const signed = await tx.sessions.update(session.id, {
      feedbackExperience: feedback.experience,
      feedbackDiscomfort: feedback.discomfort,
      feedbackRating: feedback.rating,
      clientSignedAt: now,
      clientChangedFeedback: false,
    });

    await tx.activity.create({
      type: "feedback_signed",
      clientId: client.id,
      coachId: session.coachId,
      message: `${clientName(client)} a signé son retour sur la séance du ${formatDate(session.performedOn)} : note ${feedback.rating}/10.`,
      createdAt: now,
    });
    await notifyLowRating(tx, signed);
  });
}
