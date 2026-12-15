"use server";

import { redirect } from "next/navigation";
import { ServiceError } from "@/lib/insights/services/errors";
import { currentMember, enroll, isProgramme, signUpMember } from "@/lib/programmes/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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
  const password = String(fd.get("password") ?? "");

  const errors: SignUpState["errors"] = {};
  if (!values.firstName) errors.firstName = "Indiquez votre prénom.";
  if (!values.lastName) errors.lastName = "Indiquez votre nom.";
  const digits = values.phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15 || !/^[+\d\s().-]+$/.test(values.phone))
    errors.phone = "Indiquez un numéro de téléphone valide.";
  if (!EMAIL.test(values.email)) errors.email = "Indiquez une adresse e-mail valide.";
  if (password.length < 8) errors.password = "Au moins 8 caractères.";
  else if (password.length > 72) errors.password = "72 caractères maximum.";
  if (Object.keys(errors).length) return { status: "error", message: "Vérifiez les champs indiqués.", errors, values };

  try {
    await signUpMember({ ...values, password, programmeSlug: slug });
  } catch (e) {
    if (e instanceof ServiceError)
      return { status: "error", message: e.message, values, existing: /connectez-vous/.test(e.message) };
    console.error("[programme signup]", e);
    return { status: "error", message: "L’inscription n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.", values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email: values.email, password });
  if (error) redirect(`/mon-programme/connexion?programme=${slug}`);
  redirect(`/mon-programme/${slug}`);
}

/** A signed-in member adds another programme. */
export async function joinProgramme(slug: string) {
  const member = await currentMember();
  if (!member) redirect(`/mon-programme/connexion?programme=${slug}`);
  await enroll(member, slug);
  redirect(`/mon-programme/${slug}`);
}
