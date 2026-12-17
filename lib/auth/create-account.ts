import "server-only";
import { ServiceError } from "@/lib/insights/services/errors";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Creates the online account of someone who signs up on the site, then runs
 * `then` with its id. If that fails the account is removed: no half-created
 * account, the visitor can simply try again.
 */
export async function createAccount(
  input: { email: string; password: string; firstName: string; lastName: string; role: "member" | "collaborator" },
  then: (userId: string) => Promise<void>,
) {
  const auth = supabaseAdmin().auth.admin;
  const { data, error } = await auth.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    app_metadata: { role: input.role },
    user_metadata: { first_name: input.firstName, last_name: input.lastName },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422)
      throw new ServiceError(
        "Cette adresse e-mail est déjà utilisée par un autre compte Peak Athletic Force. Utilisez une autre adresse ou contactez-nous.",
      );
    if (error?.code === "weak_password") throw new ServiceError("Mot de passe trop faible. Choisissez-en un plus long.");
    throw new Error(`Supabase: ${error?.message}`);
  }
  try {
    await then(data.user.id);
  } catch (e) {
    await auth.deleteUser(data.user.id);
    throw e;
  }
}
