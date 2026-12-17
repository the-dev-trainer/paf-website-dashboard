import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Rate limiting for sign-in and public forms, stored in Supabase
 * (`rate_limit_hits`, see the 20261216160000_rate_limits migration) so the
 * limit holds across all server instances.
 *
 * Sign-ins need it here, not only in Supabase Auth: Supabase sees the
 * requests coming from this server, not from the visitor, so its own per-IP
 * limit cannot tell one visitor from another.
 *
 * Keys are SHA-256 hashes: no IP address or e-mail is stored in clear.
 * If the table is missing (migration not run yet), requests are let through
 * and a warning is logged, so the site keeps working.
 */

export const TOO_MANY = "Trop de tentatives. Réessayez dans quelques minutes.";

/** Limits: at most `max` attempts per `windowSec` seconds. */
export const LIMITS = {
  login: { max: 10, windowSec: 15 * 60 },
  loginEmail: { max: 10, windowSec: 15 * 60 },
  booking: { max: 5, windowSec: 60 * 60 },
  registration: { max: 5, windowSec: 60 * 60 },
  signup: { max: 5, windowSec: 60 * 60 },
  paymentRef: { max: 10, windowSec: 60 * 60 },
  message: { max: 60, windowSec: 10 * 60 },
  newsletter: { max: 5, windowSec: 60 * 60 },
} as const;

export type LimitName = keyof typeof LIMITS;

/** The visitor's IP address, as set by the host (Vercel sets x-real-ip and x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

let warned = false;

/** Records one attempt; false if the limit was already reached. */
export async function allow(name: LimitName, id: string): Promise<boolean> {
  const { max, windowSec } = LIMITS[name];
  const db = supabaseAdmin();
  const key = hash(`${name}:${id.toLowerCase()}`);
  const since = new Date(Date.now() - windowSec * 1000).toISOString();

  // Not a head request: those hide errors such as a missing table.
  const { count, error } = await db
    .from("rate_limit_hits")
    .select("id", { count: "exact" })
    .eq("bucket", name)
    .eq("key", key)
    .gte("created_at", since)
    .limit(1);
  if (error) {
    if (!warned) console.warn("[rate-limit] disabled:", error.message);
    warned = true;
    return true;
  }
  if ((count ?? 0) >= max) return false;

  const insert = await db.from("rate_limit_hits").insert({ bucket: name, key });
  if (insert.error) console.warn("[rate-limit]", insert.error.message);
  // Now and then, forget attempts older than a day.
  if (Math.random() < 0.02)
    await db.from("rate_limit_hits").delete().lt("created_at", new Date(Date.now() - 86_400_000).toISOString());
  return true;
}

/** Same as `allow`, keyed on the visitor's IP address. */
export async function allowIp(name: LimitName): Promise<boolean> {
  return allow(name, await clientIp());
}
