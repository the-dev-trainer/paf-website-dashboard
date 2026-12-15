import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { repo } from "../data";
import type { Client, Coach } from "../types";

/**
 * Data Access Layer guards. Every page and every Server Action calls one of
 * these: the proxy redirect is only an optimistic first check.
 *
 * A Supabase Auth user is a coach if a `coaches` row points to it, and a
 * client if a `clients` row does. Nothing else gets in.
 */

/** The signed-in Supabase user, verified (JWT signature checked), once per request. */
export const getAuthUser = cache(async (): Promise<{ id: string; email: string } | null> => {
  // Signed-in pages are per request: the token check and the pages after it
  // read the current time, which must stay out of any prerender (Partial
  // Prefetching can resolve cookies while prerendering).
  await io();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: String(data.claims.email ?? "").toLowerCase() };
});

/** The coach behind a Supabase user. Links the account on first sign in by e-mail. */
/** Coaches whose access an admin turned off are refused, like unknown users. */
export async function coachForUser(user: { id: string; email: string }): Promise<Coach | null> {
  const linked = await repo.coaches.findByUserId(user.id);
  if (linked) return linked.active ? linked : null;
  if (!user.email) return null;
  const byEmail = await repo.coaches.findByEmail(user.email);
  if (!byEmail || byEmail.userId || !byEmail.active) return null;
  return repo.coaches.update(byEmail.id, { userId: user.id });
}

/** The client behind a Supabase user, only while their access is active. */
export async function activeClientForUser(userId: string): Promise<Client | null> {
  const client = await repo.clients.findByUserId(userId);
  if (!client || client.status !== "active" || !client.portalActive) return null;
  return client;
}

export const requireCoach = cache(async (): Promise<Coach> => {
  const user = await getAuthUser();
  if (!user) redirect("/connexion");
  const coach = await coachForUser(user);
  if (!coach) redirect("/connexion?refus=1");
  return coach;
});

export const requireClient = cache(async (): Promise<Client> => {
  const user = await getAuthUser();
  if (!user) redirect("/espace-client/connexion");
  const client = await activeClientForUser(user.id);
  if (!client) redirect("/espace-client/connexion?refus=1");
  return client;
});
