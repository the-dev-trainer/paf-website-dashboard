"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { wrongDoorMessage } from "@/lib/auth/account-kind";
import { ServiceError } from "@/lib/insights/services/errors";
import { isPaymentMethod } from "@/lib/payment";
import { REFERENCE } from "@/lib/programmes/model";
import { isProgramme, memberByUserId, requireMember, submitPayment } from "@/lib/programmes/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type MemberLoginState = { status: "idle" | "error"; message?: string; email?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function memberSignIn(_prev: MemberLoginState, fd: FormData): Promise<MemberLoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const programme = String(fd.get("programme") ?? "");
  if (!EMAIL.test(email)) return { status: "error", message: "Saisissez une adresse e-mail valide.", email };
  if (!password) return { status: "error", message: "Saisissez votre mot de passe.", email };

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
      message: other ?? "Ce compte ne suit pas de programme en ligne. Inscrivez-vous depuis la page d’un programme.",
      email,
    };
  }
  // Coming from a programme's sign-up page: back there to add it.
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
