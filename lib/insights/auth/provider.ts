import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Authentication provider contract.
 *
 * The temporary development provider below checks one allowed e-mail and a
 * password read from environment variables, on the server only. To move to
 * Supabase Auth, implement `AuthProvider` with `supabase.auth.signInWithPassword`
 * and switch `authProvider` at the bottom of this file. Nothing else changes.
 */
export type SignInResult =
  | { ok: true; email: string }
  | { ok: false; reason: "invalid_credentials" | "not_configured" };

export interface AuthProvider {
  signIn(email: string, password: string): Promise<SignInResult>;
}

const digest = (v: string) => createHash("sha256").update(v, "utf8").digest();

/** Compares without leaking timing information about the expected value. */
const safeEqual = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export const devPasswordProvider: AuthProvider = {
  async signIn(email, password) {
    const allowedEmail = process.env.INSIGHTS_ALLOWED_EMAIL?.trim().toLowerCase();
    const devPassword = process.env.INSIGHTS_DEV_PASSWORD;
    const allowedInProd = process.env.INSIGHTS_ALLOW_DEV_AUTH === "true";

    // Fail closed: missing configuration, or a production build without explicit opt-in.
    if (!allowedEmail || !devPassword || devPassword.length < 12) return { ok: false, reason: "not_configured" };
    if (process.env.NODE_ENV === "production" && !allowedInProd) return { ok: false, reason: "not_configured" };

    const normalized = email.trim().toLowerCase();
    // Both comparisons always run, so a wrong e-mail and a wrong password take the same time.
    const emailOk = safeEqual(normalized, allowedEmail);
    const passwordOk = safeEqual(password, devPassword);
    return emailOk && passwordOk ? { ok: true, email: normalized } : { ok: false, reason: "invalid_credentials" };
  },
};

export const authProvider: AuthProvider = devPasswordProvider;
