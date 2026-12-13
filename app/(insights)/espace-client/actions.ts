"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { activeClientForUser, requireClient } from "@/lib/insights/auth/dal";
import { cancelBookingAsClient } from "@/lib/insights/services/bookings";
import { ServiceError } from "@/lib/insights/services/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ClientLoginState = { status: "idle" | "error"; message?: string; email?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function clientSignIn(_prev: ClientLoginState, formData: FormData): Promise<ClientLoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!EMAIL.test(email)) return { status: "error", message: "Saisissez une adresse e-mail valide.", email };
  if (!password) return { status: "error", message: "Saisissez votre mot de passe.", email };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    if (error?.code === "over_request_rate_limit")
      return { status: "error", message: "Trop de tentatives. Réessayez dans quelques minutes.", email };
    return { status: "error", message: "Adresse e-mail ou mot de passe incorrect.", email };
  }
  if (!(await activeClientForUser(data.user.id))) {
    await supabase.auth.signOut();
    return {
      status: "error",
      message: "Votre accès n’est pas encore activé. Contactez votre coach pour l’activer.",
      email,
    };
  }
  redirect("/espace-client");
}

export async function clientSignOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/espace-client/connexion");
}

export type CancelState = { ok: boolean; message: string; locked?: boolean };

export async function cancelMyBookingAction(bookingId: string): Promise<CancelState> {
  const client = await requireClient();
  try {
    const r = await cancelBookingAsClient(client, bookingId);
    revalidatePath("/espace-client");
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
