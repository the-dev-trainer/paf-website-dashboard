"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changeOwnPassword, type PasswordState } from "@/lib/auth/change-password";
import { wrongDoorMessage } from "@/lib/auth/account-kind";
import { activeClientForUser, getAuthUser, requireClient } from "@/lib/insights/auth/dal";
import { cancelBookingAsClient } from "@/lib/insights/services/bookings";
import { ServiceError } from "@/lib/insights/services/errors";
import { signSessionFeedback } from "@/lib/insights/services/feedback";
import { sendAsClient } from "@/lib/insights/services/messages";
import { recordSignOut } from "@/lib/insights/services/presence";
import { signRecapAsClient } from "@/lib/insights/services/recaps";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { INVALID, isValid, loginSchema, parsed, zId } from "@/lib/validation";
import { z } from "zod";
import { allow, allowIp, TOO_MANY } from "@/lib/security/rate-limit";

const feedbackInput = z.object({
  sessionId: zId,
  experience: z.string().max(5000),
  discomfort: z.string().max(5000),
  rating: z.number().int().min(0).max(10),
});

export type ClientLoginState = { status: "idle" | "error"; message?: string; email?: string };

export async function clientSignIn(_prev: ClientLoginState, formData: FormData): Promise<ClientLoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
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
  if (!(await activeClientForUser(data.user.id))) {
    const other = await wrongDoorMessage(data.user.id, "client");
    await supabase.auth.signOut();
    return {
      status: "error",
      message: other ?? "Votre accès n’est pas encore activé. Contactez votre coach pour l’activer.",
      email,
    };
  }
  redirect("/espace-client");
}

export async function clientSignOut() {
  const user = await getAuthUser();
  const client = user && (await activeClientForUser(user.id));
  if (client) await recordSignOut({ id: client.id, kind: "client" });
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/espace-client/connexion");
}

export async function sendMyMessageAction(body: string): Promise<{ ok: boolean; message?: string }> {
  const client = await requireClient();
  if (typeof body !== "string") return { ok: false, message: INVALID };
  try {
    await sendAsClient(client, body);
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, message: e.message };
    console.error("[Espace client]", e);
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez dans un instant." };
  }
}

export async function changeMyPasswordAction(_prev: PasswordState, fd: FormData): Promise<PasswordState> {
  await requireClient();
  return changeOwnPassword(fd);
}

export type CancelState = { ok: boolean; message: string; locked?: boolean };

export async function cancelMyBookingAction(bookingId: string): Promise<CancelState> {
  const client = await requireClient();
  if (!isValid(zId, bookingId)) return { ok: false, message: INVALID };
  try {
    const r = await cancelBookingAsClient(client, bookingId);
    revalidatePath("/(insights)/espace-client/(espace)", "layout");
    // The coach's dashboard shows the new notification and counters too.
    revalidatePath("/insights", "layout");
    return {
      ok: true,
      locked: r.locked,
      message: r.locked
        ? "Séance annulée. Vous avez utilisé toutes vos annulations : vous ne pouvez plus annuler de séance sur ce pack."
        : `Séance annulée. Il vous reste ${r.left} annulation possible sur ce pack.`,
    };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, message: e.message };
    console.error("[Espace client]", e);
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez dans un instant." };
  }
}

export type SignState = { ok: boolean; message: string };

/** The client gives and signs the feedback of one of their sessions. */
export async function signFeedbackAction(input: {
  sessionId: string;
  experience: string;
  discomfort: string;
  rating: number;
}): Promise<SignState> {
  const client = await requireClient();
  const data = parsed(feedbackInput, input);
  if (!data) return { ok: false, message: INVALID };
  try {
    await signSessionFeedback(client, data);
    revalidatePath("/(insights)/espace-client/(espace)", "layout");
    // Coaches see the signed rating, the averages and any alert.
    revalidatePath("/insights", "layout");
    return { ok: true, message: "Merci ! Votre avis est enregistré." };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, message: e.message };
    console.error("[Espace client]", e);
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez dans un instant." };
  }
}

/** The client signs the recap of a finished pack. Their coach signs it next. */
export async function signRecapAsClientAction(packId: string): Promise<SignState> {
  const client = await requireClient();
  if (!isValid(zId, packId)) return { ok: false, message: INVALID };
  try {
    await signRecapAsClient(client, packId);
    revalidatePath("/(insights)/espace-client/(espace)", "layout");
    revalidatePath("/insights", "layout");
    return { ok: true, message: "Merci ! Votre bilan est signé. Votre coach va le signer à son tour." };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, message: e.message };
    console.error("[Espace client]", e);
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez dans un instant." };
  }
}
