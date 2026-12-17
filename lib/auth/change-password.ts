import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PasswordState = { ok?: boolean; message?: string; errors?: { password?: string; confirm?: string } };

/** Changes the password of the signed-in account (coach, client or collaborator). The caller checks who is signed in. */
export async function changeOwnPassword(fd: FormData): Promise<PasswordState> {
  const password = String(fd.get("password") ?? "");
  const errors: PasswordState["errors"] = {};
  if (password.length < 8) errors.password = "Au moins 8 caractères.";
  else if (password.length > 72) errors.password = "72 caractères maximum.";
  if (String(fd.get("confirm") ?? "") !== password) errors.confirm = "Les deux mots de passe ne correspondent pas.";
  if (Object.keys(errors).length) return { errors };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { errors: { password: "C’est déjà votre mot de passe actuel." } };
    if (error.code === "weak_password") return { errors: { password: "Mot de passe trop faible." } };
    console.error("[password]", error);
    return { message: "Impossible de modifier le mot de passe. Réessayez." };
  }
  return { ok: true, message: "Mot de passe modifié." };
}
