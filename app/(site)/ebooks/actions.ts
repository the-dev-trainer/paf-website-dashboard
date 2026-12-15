"use server";

import { redirect } from "next/navigation";
import type { SignUpState } from "@/app/(site)/cours-en-ligne/actions";
import { SLUG } from "@/lib/ebooks/model";
import { getPublishedEbook } from "@/lib/ebooks/service";
import { ServiceError } from "@/lib/insights/services/errors";
import { signUpMember } from "@/lib/programmes/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

/**
 * A visitor creates their online account to buy an e-book, then goes on to
 * the payment, in their space. Same account as the online programmes.
 */
export async function signUpForEbook(slug: string, _prev: SignUpState, fd: FormData): Promise<SignUpState> {
  if (!SLUG.test(slug) || !(await getPublishedEbook(slug)))
    return { status: "error", message: "Cet e-book n’est plus disponible. Rechargez la page." };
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
    await signUpMember({ ...values, password });
  } catch (e) {
    if (e instanceof ServiceError)
      return { status: "error", message: e.message, values, existing: /connectez-vous/.test(e.message) };
    console.error("[ebook signup]", e);
    return { status: "error", message: "La création du compte n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.", values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email: values.email, password });
  if (error) redirect(`/mon-programme/connexion?ebook=${slug}`);
  redirect(`/mon-programme/ebooks/${slug}`);
}
