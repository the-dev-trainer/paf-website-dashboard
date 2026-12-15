"use server";

import { redirect } from "next/navigation";
import { wrongDoorMessage } from "@/lib/auth/account-kind";
import { coachForUser } from "@/lib/insights/auth/dal";
import { setRole } from "@/lib/insights/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LoginState = { status: "idle" | "error"; message?: string; email?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only internal dashboard paths are accepted as a return destination. */
const safeNext = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return s.startsWith("/insights") && !s.startsWith("//") ? s : "/insights";
};

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!EMAIL.test(email)) return { status: "error", message: "Saisissez une adresse e-mail valide.", email };
  if (!password) return { status: "error", message: "Saisissez votre mot de passe.", email };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    if (error?.code === "over_request_rate_limit")
      return { status: "error", message: "Trop de tentatives. Réessayez dans quelques minutes.", email };
    return { status: "error", message: "Adresse e-mail ou mot de passe incorrect.", email };
  }

  const coach = await coachForUser({ id: data.user.id, email: (data.user.email ?? email).toLowerCase() });
  if (!coach) {
    const other = await wrongDoorMessage(data.user.id, "coach");
    await supabase.auth.signOut();
    return { status: "error", message: other ?? "Ce compte n’a pas accès à PAF Insights.", email };
  }
  if (data.user.app_metadata?.role !== "coach") {
    await setRole(data.user.id, "coach");
    // New token so the role is in the session cookie right away.
    await supabase.auth.refreshSession();
  }
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
