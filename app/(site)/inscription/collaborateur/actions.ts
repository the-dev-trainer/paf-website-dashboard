"use server";

import { redirect } from "next/navigation";
import { signUpCollaborator } from "@/lib/collaborators/service";
import { ServiceError } from "@/lib/insights/services/errors";
import { allowIp, TOO_MANY } from "@/lib/security/rate-limit";
import { BOT_CHECK_FAILED, verifyTurnstile } from "@/lib/security/turnstile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { collaboratorSchema, fieldErrors, formValues } from "@/lib/validation";

type Field = "firstName" | "lastName" | "phone" | "email" | "password" | "commitment";
export type CollaboratorFormState = {
  status: "idle" | "error";
  message?: string;
  errors?: Partial<Record<Field, string>>;
  /** This e-mail already has a collaborator account: offer to sign in. */
  existing?: boolean;
};

/** Creates the account and the promo code, which waits for an admin. */
export async function collaboratorSignUpAction(_prev: CollaboratorFormState, fd: FormData): Promise<CollaboratorFormState> {
  const raw = formValues(fd);
  // Hidden field that people never fill: bots do. Send them away quietly.
  if (raw.website) redirect("/");
  const input = collaboratorSchema.safeParse(raw);
  if (!input.success) return { status: "error", message: "Vérifiez les champs indiqués.", errors: fieldErrors<Field>(input.error) };
  if (!(await allowIp("signup"))) return { status: "error", message: TOO_MANY };
  if (!(await verifyTurnstile(fd))) return { status: "error", message: BOT_CHECK_FAILED };

  const { firstName, lastName, phone, email, password } = input.data;
  try {
    await signUpCollaborator({ firstName, lastName, phone, email, password });
  } catch (e) {
    if (e instanceof ServiceError) return { status: "error", message: e.message, existing: /connectez-vous/.test(e.message) };
    console.error("[collaborator signup]", e);
    return { status: "error", message: "L’inscription n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp." };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  redirect(error ? "/espace-collaborateur/connexion" : "/espace-collaborateur");
}
