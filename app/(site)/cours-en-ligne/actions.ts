"use server";

import { redirect } from "next/navigation";
import { ServiceError } from "@/lib/insights/services/errors";
import { currentMember, enroll, isProgramme, signUpMember } from "@/lib/programmes/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fieldErrors, formValues, signUpSchema } from "@/lib/validation";
import { allowIp, TOO_MANY } from "@/lib/security/rate-limit";
import { BOT_CHECK_FAILED, verifyTurnstile } from "@/lib/security/turnstile";

export type SignUpField = "firstName" | "lastName" | "phone" | "email" | "password";

export type SignUpState = {
  status: "idle" | "error";
  message?: string;
  errors?: Partial<Record<SignUpField, string>>;
  /** What was typed (never the password), so the form keeps it after an error. */
  values?: Partial<Record<Exclude<SignUpField, "password">, string>>;
  /** The e-mail already has a member account: offer to sign in. */
  existing?: boolean;
};

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

/** A visitor creates their account and signs up to the programme, then goes on to pay. */
export async function signUpToProgramme(slug: string, _prev: SignUpState, fd: FormData): Promise<SignUpState> {
  if (!isProgramme(slug)) return { status: "error", message: "Programme introuvable. Rechargez la page." };
  // Hidden field that people never fill: bots do.
  if (text(fd, "website", 200)) redirect("/");

  const values = {
    firstName: text(fd, "firstName", 60),
    lastName: text(fd, "lastName", 60),
    phone: text(fd, "phone", 30),
    email: text(fd, "email", 120).toLowerCase(),
  };
  const input = signUpSchema.safeParse(formValues(fd));
  if (!input.success)
    return { status: "error", message: "Vérifiez les champs indiqués.", errors: fieldErrors(input.error), values };
  const { password, ...account } = input.data;
  if (!(await allowIp("signup"))) return { status: "error", message: TOO_MANY, values };
  if (!(await verifyTurnstile(fd))) return { status: "error", message: BOT_CHECK_FAILED, values };

  try {
    await signUpMember({ ...account, password, programmeSlug: slug });
  } catch (e) {
    if (e instanceof ServiceError)
      return { status: "error", message: e.message, values, existing: /connectez-vous/.test(e.message) };
    console.error("[programme signup]", e);
    return { status: "error", message: "L’inscription n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.", values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email: account.email, password });
  if (error) redirect(`/mon-programme/connexion?programme=${slug}`);
  redirect(`/mon-programme/${slug}`);
}

/** A signed-in member adds another programme. */
export async function joinProgramme(slug: string) {
  if (!isProgramme(slug)) redirect("/#programmes");
  const member = await currentMember();
  if (!member) redirect(`/mon-programme/connexion?programme=${slug}`);
  await enroll(member, slug);
  redirect(`/mon-programme/${slug}`);
}
