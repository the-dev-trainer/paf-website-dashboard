"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authProvider } from "@/lib/insights/auth/provider";
import { clearFailures, isRateLimited, minutesUntilRetry, recordFailure } from "@/lib/insights/auth/rate-limit";
import { createSession, deleteSession } from "@/lib/insights/auth/session";
import { repo } from "@/lib/insights/data";

export type LoginState = { status: "idle" | "error"; message?: string; email?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only internal dashboard paths are accepted as a return destination. */
const safeNext = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return s.startsWith("/insights") && !s.startsWith("//") ? s : "/insights";
};

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!EMAIL.test(email)) return { status: "error", message: "Saisissez une adresse e-mail valide.", email };
  if (!password) return { status: "error", message: "Saisissez votre mot de passe.", email };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  if (isRateLimited(ip))
    return {
      status: "error",
      message: `Trop de tentatives échouées. Réessayez dans ${minutesUntilRetry(ip)} min.`,
      email,
    };

  const result = await authProvider.signIn(email, password);
  if (!result.ok) {
    if (result.reason === "not_configured") {
      return {
        status: "error",
        message: "L’authentification n’est pas configurée sur ce serveur. Consultez le fichier .env.example.",
        email,
      };
    }
    recordFailure(ip);
    return { status: "error", message: "Adresse e-mail ou mot de passe incorrect.", email };
  }
  clearFailures(ip);

  // Link the authorized e-mail to its coach record (the owner account by default).
  let coach = await repo.coaches.findByEmail(result.email);
  if (!coach) coach = await repo.coaches.update("coach-alioune", { email: result.email });

  await createSession(coach.id, result.email);
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  await deleteSession();
  redirect("/connexion");
}
