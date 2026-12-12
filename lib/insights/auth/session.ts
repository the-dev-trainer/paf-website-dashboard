import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_MAX_AGE, sessionSecret, signToken, verifyToken, type SessionPayload } from "./token";

export async function createSession(coachId: string, email: string) {
  const secret = sessionSecret();
  if (!secret) throw new Error("INSIGHTS_SESSION_SECRET manquant ou trop court (32 caractères minimum).");
  const token = await signToken({ sub: coachId, email, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE }, secret);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function readSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifyToken(token, sessionSecret());
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
