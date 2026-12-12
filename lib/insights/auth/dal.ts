import "server-only";
import { redirect } from "next/navigation";
import { repo } from "../data";
import type { Coach } from "../types";
import { readSession } from "./session";

/**
 * Data Access Layer guard. Every dashboard page and every Server Action
 * calls this: the proxy redirect is only an optimistic first check.
 */
export async function requireCoach(): Promise<Coach> {
  const session = await readSession();
  if (!session) redirect("/connexion");
  const coach = await repo.coaches.get(session.sub);
  // The session must still match the authorized coach record.
  if (!coach || coach.email?.toLowerCase() !== session.email.toLowerCase()) redirect("/connexion");
  return coach;
}
