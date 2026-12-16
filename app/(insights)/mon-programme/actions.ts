"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { wrongDoorMessage } from "@/lib/auth/account-kind";
import { ServiceError } from "@/lib/insights/services/errors";
import { isPaymentMethod } from "@/lib/payment";
import { SLUG } from "@/lib/ebooks/model";
import { submitEbookPurchase } from "@/lib/ebooks/service";
import { REFERENCE } from "@/lib/programmes/model";
import { isProgramme, memberByUserId, requireMember, submitPayment } from "@/lib/programmes/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { INVALID, isValid, loginSchema, zSlug } from "@/lib/validation";
import { allow, allowIp, TOO_MANY } from "@/lib/security/rate-limit";

export type MemberLoginState = { status: "idle" | "error"; message?: string; email?: string };

export async function memberSignIn(_prev: MemberLoginState, fd: FormData): Promise<MemberLoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const programme = String(fd.get("programme") ?? "");
  const ebook = String(fd.get("ebook") ?? "");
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
  if (!(await memberByUserId(data.user.id).catch(() => null))) {
    const other = await wrongDoorMessage(data.user.id, "member");
    await supabase.auth.signOut();
    return {
      status: "error",
      message: other ?? "Ce compte n’est pas un compte de cours en ligne ou d’e-books. Créez-le depuis la page d’un programme ou d’un e-book.",
      email,
    };
  }
  // Coming from a programme's sign-up page: back there to add it. From an
  // e-book: straight to its payment.
  if (SLUG.test(ebook)) redirect(`/mon-programme/ebooks/${ebook}`);
  redirect(isProgramme(programme) ? `/cours-en-ligne/${programme}/inscription` : "/mon-programme");
}

export async function memberSignOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/mon-programme/connexion");
}

export type MemberPaymentState = { status: "idle" | "error"; message?: string; reference?: string };

/** The member gives the reference of their Wave / Orange Money transaction for the next month. */
export async function declareProgrammePayment(
  slug: string,
  _prev: MemberPaymentState,
  fd: FormData,
): Promise<MemberPaymentState> {
  const member = await requireMember();
  if (!isValid(zSlug, slug)) return { status: "error", message: INVALID };
  if (!(await allowIp("paymentRef"))) return { status: "error", message: TOO_MANY };
  const method = String(fd.get("paymentMethod") ?? "");
  const reference = String(fd.get("reference") ?? "").trim().slice(0, 60);
  if (!isPaymentMethod(method)) return { status: "error", message: "Choisissez Wave ou Orange Money.", reference };
  if (!REFERENCE.test(reference))
    return { status: "error", message: "Saisissez la référence de la transaction (lettres et chiffres).", reference };
  try {
    await submitPayment(member, slug, method, reference);
  } catch (e) {
    if (e instanceof ServiceError) return { status: "error", message: e.message, reference };
    console.error("[programme payment]", e);
    return { status: "error", message: "L’envoi n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.", reference };
  }
  revalidatePath("/insights/programmes");
  redirect(`/mon-programme/${slug}`);
}

/**
 * The member gives the reference of their Wave payment for an e-book. The
 * purchase is recorded as "pending": no access until an admin approves it.
 */
export async function declareEbookPayment(slug: string, _prev: MemberPaymentState, fd: FormData): Promise<MemberPaymentState> {
  const member = await requireMember();
  if (!isValid(zSlug, slug)) return { status: "error", message: INVALID };
  if (!(await allowIp("paymentRef"))) return { status: "error", message: TOO_MANY };
  const reference = String(fd.get("reference") ?? "").trim().slice(0, 60);
  if (!REFERENCE.test(reference))
    return { status: "error", message: "Saisissez la référence de la transaction Wave (lettres et chiffres).", reference };
  try {
    await submitEbookPurchase(member, slug, reference);
  } catch (e) {
    if (e instanceof ServiceError) return { status: "error", message: e.message, reference };
    console.error("[ebook payment]", e);
    return { status: "error", message: "L’envoi n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.", reference };
  }
  revalidatePath("/insights/ebooks");
  redirect(`/mon-programme/ebooks/${slug}`);
}
