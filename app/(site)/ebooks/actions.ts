"use server";

import { redirect } from "next/navigation";
import type { SignUpState } from "@/app/(site)/cours-en-ligne/actions";
import { SLUG } from "@/lib/ebooks/model";
import { getPublishedEbook } from "@/lib/ebooks/service";
import { ServiceError } from "@/lib/insights/services/errors";
import { signUpMember } from "@/lib/programmes/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fieldErrors, formValues, signUpSchema } from "@/lib/validation";
import { allowIp, TOO_MANY } from "@/lib/security/rate-limit";
import { BOT_CHECK_FAILED, verifyTurnstile } from "@/lib/security/turnstile";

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
  const input = signUpSchema.safeParse(formValues(fd));
  if (!input.success)
    return { status: "error", message: "Vérifiez les champs indiqués.", errors: fieldErrors(input.error), values };
  const { password, ...account } = input.data;
  if (!(await allowIp("signup"))) return { status: "error", message: TOO_MANY, values };
  if (!(await verifyTurnstile(fd))) return { status: "error", message: BOT_CHECK_FAILED, values };

  try {
    await signUpMember({ ...account, password });
  } catch (e) {
    if (e instanceof ServiceError)
      return { status: "error", message: e.message, values, existing: /connectez-vous/.test(e.message) };
    console.error("[ebook signup]", e);
    return { status: "error", message: "La création du compte n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.", values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email: account.email, password });
  if (error) redirect(`/mon-programme/connexion?ebook=${slug}`);
  redirect(`/mon-programme/ebooks/${slug}`);
}
