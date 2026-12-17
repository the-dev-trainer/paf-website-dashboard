"use server";

import { redirect } from "next/navigation";
import { wrongDoorMessage } from "@/lib/auth/account-kind";
import { coachForUser, getAuthUser } from "@/lib/insights/auth/dal";
import { setRole } from "@/lib/insights/auth/roles";
import { recordSignOut } from "@/lib/insights/services/presence";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validation";
import { allow, allowIp, TOO_MANY } from "@/lib/security/rate-limit";

export type LoginState = { status: "idle" | "error"; message?: string; email?: string };

/** Only internal dashboard paths are accepted as a return destination. */
const safeNext = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return s.startsWith("/insights") && !s.startsWith("//") ? s : "/insights";
};

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const input = loginSchema.safeParse({ email, password });
  if (!input.success) return { status: "error", message: input.error.issues[0].message, email };
  if (!(await allowIp("login")) || !(await allow("loginEmail", email))) return { status: "error", message: TOO_MANY, email };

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
  const user = await getAuthUser();
  const coach = user && (await coachForUser(user));
  if (coach) await recordSignOut({ id: coach.id, kind: "coach" });
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
