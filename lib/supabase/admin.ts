import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

let admin: SupabaseClient | null = null;

/**
 * Server-only client with the secret key: bypasses Row Level Security.
 * Every caller must have checked the signed-in coach or client first
 * (requireCoach / requireClient). Never import this from a client component.
 */
export function supabaseAdmin(): SupabaseClient {
  if (admin) return admin;
  const { url } = supabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Supabase n’est pas configuré : renseignez SUPABASE_SECRET_KEY dans .env.local.");
  admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}
