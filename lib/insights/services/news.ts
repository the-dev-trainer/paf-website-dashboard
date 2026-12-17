import "server-only";
import { collaboratorsToDecide } from "@/lib/collaborators/service";
import { registrationsToHandle } from "@/lib/finance/service";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { canSeeClient } from "../auth/access";
import { repo } from "../data";
import { addDays, formatDate, todayISO } from "../domain/dates";
import { sectionOf, type Birthday, type News } from "../domain/news";
import type { Coach } from "../types";
import { unreadForAdmins } from "./messages";

/**
 * Birthdays (one free session, added by the database) and what is new in each
 * section. Nothing here may break a page: before the birthdays_section_news
 * migration there are simply no birthdays and no new numbers.
 */

const db = () => supabaseAdmin();

async function quietly<T>(what: string, otherwise: T, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[news] ${what}:`, e instanceof Error ? e.message : e);
    return otherwise;
  }
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Adds the free session of today's birthdays. Calling it again changes nothing. */
export const grantBirthdayGifts = () =>
  quietly("birthday gifts", undefined, () => rpc<void>("grant_birthday_gifts", { p_today: todayISO() }));

/** Alerts the admins about clients who left two sessions in a row without feedback. */
export const alertMissingFeedback = () => quietly("missing feedback", undefined, () => rpc<void>("alert_missing_feedback", {}));

type Gift = { id: string; client_id: string; birthday: string; added_at: string | null; created_at: string };

async function recentGifts(clientId?: string): Promise<Gift[]> {
  let q = db().from("birthday_gifts").select("*").gte("created_at", `${addDays(todayISO(), -7)}T00:00:00Z`);
  if (clientId) q = q.eq("client_id", clientId);
  const { data, error } = await q.order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as Gift[];
}

/** Birthdays this coach has not been told about yet: all for admins, their own clients for the others. */
async function birthdaysFor(coach: Coach): Promise<Birthday[]> {
  const gifts = await recentGifts();
  if (gifts.length === 0) return [];
  const [clients, { data, error }] = await Promise.all([
    repo.clients.list(),
    db().from("section_seen").select("*").eq("coach_id", coach.id).eq("section", "birthdays").maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const seen = data ? Date.parse(data.seen_at as string) : 0;
  return gifts.flatMap((g) => {
    const c = clients.find((x) => x.id === g.client_id);
    if (!c || !canSeeClient(coach, c) || Date.parse(g.created_at) <= seen) return [];
    const when = g.birthday === todayISO() ? "aujourd’hui" : `le ${formatDate(g.birthday)}`;
    return [{ id: g.id, clientId: c.id, name: `${c.firstName} ${c.lastName}`, when, added: !!g.added_at, createdAt: g.created_at }];
  });
}

/** `path`: the page being read, whose section is then seen. `fresh`: that page has something new to load. */
export async function newsFor(coach: Coach, path?: string): Promise<News & { fresh: boolean }> {
  await grantBirthdayGifts();
  const [birthdays, news, messages, collaborateurs] = await Promise.all([
    quietly("birthdays", [], () => birthdaysFor(coach)),
    coach.isAdmin
      ? quietly<{ counts: News["counts"]; fresh: boolean } | null>("sections", null, () =>
          rpc("section_news", { p_coach: coach.id, p_open: path ? sectionOf(path) : null }),
        )
      : { counts: {}, fresh: false },
    coach.isAdmin ? unreadForAdmins() : 0,
    coach.isAdmin ? collaboratorsToDecide() : 0,
  ]);
  const { counts, fresh } = news ?? { counts: { inscriptions: await registrationsToHandle() }, fresh: false };
  return { birthdays, counts: { ...counts, messages, collaborateurs }, fresh };
}

export const birthdaysSeen = (coach: Coach, until: string) =>
  quietly("birthdays seen", undefined, () => rpc<void>("birthdays_seen", { p_coach: coach.id, p_until: until }));

/** For the client space: their birthday of the last 7 days, if any. */
export async function myBirthday(clientId: string): Promise<{ id: string; today: boolean; added: boolean } | null> {
  const gift = await quietly("my birthday", undefined, async () => (await recentGifts(clientId)).at(-1));
  return gift ? { id: gift.id, today: gift.birthday === todayISO(), added: !!gift.added_at } : null;
}
