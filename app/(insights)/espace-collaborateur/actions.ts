"use server";

import { redirect } from "next/navigation";
import type { ClientLoginState } from "@/app/(insights)/espace-client/actions";
import { wrongDoorMessage } from "@/lib/auth/account-kind";
import { changeOwnPassword, type PasswordState } from "@/lib/auth/change-password";
import { collaboratorByUserId, requireCollaborator } from "@/lib/collaborators/service";
import { allow, allowIp, TOO_MANY } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validation";

export async function collaboratorSignIn(_prev: ClientLoginState, fd: FormData): Promise<ClientLoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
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
  if (!(await collaboratorByUserId(data.user.id).catch(() => null))) {
    const other = await wrongDoorMessage(data.user.id, "collaborator");
    await supabase.auth.signOut();
    return { status: "error", message: other ?? "Ce compte n’est pas un compte collaborateur.", email };
  }
  redirect("/espace-collaborateur");
}

export async function collaboratorSignOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/espace-collaborateur/connexion");
}

export async function changeCollaboratorPasswordAction(_prev: PasswordState, fd: FormData): Promise<PasswordState> {
  await requireCollaborator();
  return changeOwnPassword(fd);
}
