import "server-only";
import { redirect } from "next/navigation";
import { repo } from "../data";
import { ServiceError } from "../services/errors";
import type { Client, Coach, Notification } from "../types";
import { requireCoach } from "./dal";

/**
 * Who sees what in the coach dashboard.
 *
 * Admins (Coach Alioune, Docteur Aroua) see every client, the consultations,
 * the clients' ratings and feedback, and manage the other coaches.
 * Other coaches only see the clients assigned to them. They never see the
 * consultations, and never the ratings or feedback, except in the
 * end-of-pack recaps they have to sign.
 */

export const canSeeClient = (coach: Coach, client: Pick<Client, "coachId">) =>
  coach.isAdmin || client.coachId === coach.id;

/** Ratings, written feedback and coach averages. */
export const canSeeFeedback = (coach: Coach) => coach.isAdmin;

export const canSeeConsultations = (coach: Coach) => coach.isAdmin;

/** Pack alerts of their own clients; rating and missing feedback alerts are for admins only. */
export function canSeeNotification(coach: Coach, n: Pick<Notification, "kind">, client: Pick<Client, "coachId"> | null) {
  if (coach.isAdmin) return true;
  if (n.kind === "low_rating" || n.kind === "feedback_missing") return false;
  return !!client && client.coachId === coach.id;
}

/** For pages: an admin, or back to the overview. */
export async function requireAdmin(): Promise<Coach> {
  const coach = await requireCoach();
  if (!coach.isAdmin) redirect("/insights");
  return coach;
}

/** For actions: the client, if this coach may work on them. Same message as a missing client. */
export async function clientForCoach(coach: Coach, clientId: string): Promise<Client> {
  const client = await repo.clients.get(clientId);
  if (!client || !canSeeClient(coach, client)) throw new ServiceError("Client introuvable.");
  return client;
}

export function assertAdmin(coach: Coach) {
  if (!coach.isAdmin) throw new ServiceError("Action réservée aux administrateurs.");
}
