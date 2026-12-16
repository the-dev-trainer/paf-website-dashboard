/**
 * Supabase settings, read from .env.local (see .env.example).
 * The URL and publishable key are safe for the browser; the secret key is
 * read only in lib/supabase/admin.ts, which is server-only.
 */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey)
    throw new Error(
      "Supabase n’est pas configuré : renseignez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dans .env.local.",
    );
  return { url, publishableKey };
}

/**
 * Auth cookies: the browser never needs to read them (there is no Supabase
 * client in the browser; every call goes through the server), so they are
 * httpOnly. Secure (HTTPS only) in production; SameSite=Lax blocks them on
 * cross-site form posts.
 */
export const authCookieOptions = {
  path: "/",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
} as const;
