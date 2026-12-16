import "server-only";
import { clientIp } from "./rate-limit";

/**
 * Cloudflare Turnstile: proves a person filled the form, without a puzzle
 * for real visitors. Used on the public forms that create records (online
 * booking, account sign-up).
 *
 * Keys: NEXT_PUBLIC_TURNSTILE_SITE_KEY (browser) and TURNSTILE_SECRET_KEY
 * (server only), from Cloudflare > Turnstile. Without the secret key the check
 * is skipped in development and refused in production, so a forgotten key
 * can't silently turn the protection off.
 */

export const BOT_CHECK_FAILED = "La vérification anti-robot a échoué. Rechargez la page et réessayez.";

export async function verifyTurnstile(fd: FormData): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error("[turnstile] TURNSTILE_SECRET_KEY is not set: public forms are refused.");
      return false;
    }
    return true;
  }
  const token = String(fd.get("cf-turnstile-response") ?? "");
  if (!token || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    const ip = await clientIp();
    if (ip !== "unknown") body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (e) {
    console.error("[turnstile]", e);
    return false;
  }
}
