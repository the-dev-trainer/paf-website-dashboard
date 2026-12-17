"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin, clientForCoach } from "@/lib/insights/auth/access";
import { requireCoach } from "@/lib/insights/auth/dal";
import { repo } from "@/lib/insights/data";
import { isISODate, toISODate } from "@/lib/insights/domain/dates";
import { startChecking } from "@/lib/insights/services/checkings";
import { openDossier } from "@/lib/insights/services/dossiers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MAX_PACK_SESSIONS } from "@/lib/insights/domain/packs";
import { isTime } from "@/lib/insights/domain/bookings";
import { createClient, renewPack, updateClient } from "@/lib/insights/services/clients";
import {
  reviewConsultationPayment,
  saveConsultation,
  setConsultationStatus,
  type PaymentDecision,
} from "@/lib/insights/services/consultations";
import { ServiceError } from "@/lib/insights/services/errors";
import { markAllNotificationsRead, markNotificationRead, notificationMessage } from "@/lib/insights/services/notifications";
import { listNotifications } from "@/lib/insights/services/queries";
import { recordSession, voidSession } from "@/lib/insights/services/sessions";
import { cancelBookingAsCoach, scheduleBooking } from "@/lib/insights/services/bookings";
import { createCoach, setCoachActive } from "@/lib/insights/services/coaches";
import { signRecapAsCoach } from "@/lib/insights/services/recaps";
import type { Coach } from "@/lib/insights/types";
import { createClientAccount, setClientPassword, setPortalActive } from "@/lib/insights/services/client-access";
import { parseClientForm, parseConsultationForm, type FieldErrors } from "@/lib/insights/services/validation";
import type { ConsultationStatus } from "@/lib/insights/types";
import { z } from "zod";
import { INVALID, isValid, parsed, zAmount, zId } from "@/lib/validation";

const recordInput = z.object({
  clientId: zId,
  packId: zId,
  requestId: z.string().min(8).max(100),
  performedOn: z.iso.date(),
  feedback: z.object({
    experience: z.string().max(5000),
    discomfort: z.string().max(5000),
    rating: z.number().int().min(0).max(10),
  }),
});

export type FormState = { ok?: boolean; message?: string; errors?: FieldErrors };

/** Business errors are shown as is; anything unexpected gets a generic message. */
function toMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  console.error("[PAF Insights]", error);
  return "Une erreur inattendue est survenue. Réessayez dans un instant.";
}

/**
 * Every mutation touches figures shown across the dashboard (badge, overview,
 * lists), so the whole /insights tree is re-rendered with fresh data.
 */
const invalidate = () => revalidatePath("/insights", "layout");

/** Coaches a client can be assigned to: any active coach for an admin, oneself otherwise. */
const coachIds = async (actor: Coach) =>
  actor.isAdmin ? (await repo.coaches.list()).filter((c) => c.active).map((c) => c.id) : [actor.id];

/** Null if `actor` may work on the client, otherwise the message to show. */
async function onClient(actor: Coach, clientId: string): Promise<string | null> {
  if (!isValid(zId, clientId)) return INVALID;
  try {
    await clientForCoach(actor, clientId);
    return null;
  } catch (e) {
    return toMessage(e);
  }
}

/* ------------------------------------------------------------------ */
/* Clients                                                             */
/* ------------------------------------------------------------------ */

export async function createClientAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const { data, errors } = parseClientForm(fd, await coachIds(coach));
  if (!data) return { errors, message: "Vérifiez les champs signalés." };
  let id: string;
  try {
    id = (await createClient(coach, data)).id;
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  redirect(`/insights/clients/${id}?cree=1`);
}

export async function updateClientAction(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const denied = await onClient(coach, clientId);
  if (denied) return { message: denied };
  const { data, errors } = parseClientForm(fd, await coachIds(coach));
  if (!data) return { errors, message: "Vérifiez les champs signalés." };
  try {
    await updateClient(coach, clientId, data);
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  redirect(`/insights/clients/${clientId}?modifie=1`);
}

export async function renewPackAction(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const denied = await onClient(coach, clientId);
  if (denied) return { message: denied };
  const totalSessions = Number(fd.get("totalSessions"));
  const startDate = String(fd.get("startDate") ?? "");
  const expiresAt = String(fd.get("expiresAt") ?? "") || null;
  const errors: FieldErrors = {};
  if (!Number.isInteger(totalSessions) || totalSessions < 1 || totalSessions > MAX_PACK_SESSIONS)
    errors.totalSessions = `Entre 1 et ${MAX_PACK_SESSIONS} séances.`;
  if (!isISODate(startDate)) errors.startDate = "Date de début requise.";
  if (expiresAt && (!isISODate(expiresAt) || expiresAt <= startDate)) errors.expiresAt = "Date invalide.";
  if (Object.keys(errors).length) return { errors };
  try {
    await renewPack(coach, { clientId, totalSessions, startDate, expiresAt });
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Nouveau pack activé." };
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

export type RecordState = FormState & {
  remaining?: number;
  completed?: number;
  total?: number;
  alert?: string | null;
  /** The same confirmation was already processed: nothing new was recorded. */
  duplicate?: boolean;
};

export async function recordSessionAction(input: {
  clientId: string;
  packId: string;
  requestId: string;
  performedOn: string;
  feedback: { experience: string; discomfort: string; rating: number };
}): Promise<RecordState> {
  const coach = await requireCoach();
  const data = parsed(recordInput, input);
  if (!data) return { ok: false, message: INVALID };
  input = data;
  const denied = await onClient(coach, input.clientId);
  if (denied) return { ok: false, message: denied };
  try {
    const r = await recordSession(coach, input);
    const client = await repo.clients.get(input.clientId);
    const name = client ? `${client.firstName} ${client.lastName}` : "Le client";
    invalidate();
    return {
      ok: true,
      completed: r.completed,
      remaining: r.remaining,
      total: r.total,
      duplicate: r.duplicate,
      message: r.duplicate
        ? "Cette séance était déjà enregistrée : rien n’a été ajouté."
        : `Séance enregistrée : ${r.completed}/${r.total}.`,
      alert: r.notification ? notificationMessage(r.notification, name).body : null,
    };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function voidSessionAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const sessionId = String(fd.get("sessionId") ?? "");
  if (!isValid(zId, sessionId)) return { ok: false, message: INVALID };
  const session = await repo.sessions.get(sessionId);
  const denied = session ? await onClient(coach, session.clientId) : "Séance introuvable.";
  if (denied) return { ok: false, message: denied };
  try {
    await voidSession(coach, { sessionId, reason: String(fd.get("reason") ?? "") });
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Séance corrigée. Le compteur du pack a été mis à jour." };
}

/* ------------------------------------------------------------------ */
/* Planned sessions                                                    */
/* ------------------------------------------------------------------ */

export async function scheduleBookingAction(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const denied = await onClient(coach, clientId);
  if (denied) return { message: denied };
  const date = String(fd.get("date") ?? "");
  const time = String(fd.get("time") ?? "");
  const errors: FieldErrors = {};
  if (!isISODate(date)) errors.date = "Date requise.";
  if (!isTime(time)) errors.time = "Heure requise.";
  if (Object.keys(errors).length) return { errors };
  try {
    await scheduleBooking(coach, { clientId, date, time });
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Séance planifiée. Le client la voit dans son espace." };
}

export async function cancelBookingAction(bookingId: string): Promise<FormState> {
  const coach = await requireCoach();
  if (!isValid(zId, bookingId)) return { ok: false, message: INVALID };
  const booking = await repo.bookings.get(bookingId);
  const denied = booking ? await onClient(coach, booking.clientId) : "Séance introuvable.";
  if (denied) return { ok: false, message: denied };
  try {
    await cancelBookingAsCoach(coach, bookingId);
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Séance annulée. Elle ne compte pas dans les annulations du client." };
}

/* ------------------------------------------------------------------ */
/* Client space access                                                 */
/* ------------------------------------------------------------------ */

export async function createClientAccountAction(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const denied = await onClient(coach, clientId);
  if (denied) return { ok: false, message: denied };
  const password = String(fd.get("password") ?? "");
  const activate = fd.get("activate") === "on";
  try {
    await createClientAccount(coach, { clientId, password, activate });
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: activate ? "Compte créé et activé." : "Compte créé. Activez le quand vous êtes prêt." };
}

export async function setClientPasswordAction(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const denied = await onClient(coach, clientId);
  if (denied) return { ok: false, message: denied };
  try {
    await setClientPassword(coach, clientId, String(fd.get("password") ?? ""));
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Mot de passe modifié." };
}

export async function setPortalActiveAction(clientId: string, active: boolean): Promise<FormState> {
  const coach = await requireCoach();
  if (typeof active !== "boolean") return { ok: false, message: INVALID };
  const denied = await onClient(coach, clientId);
  if (denied) return { ok: false, message: denied };
  try {
    await setPortalActive(coach, clientId, active);
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: active ? "Accès activé : le client peut se connecter." : "Accès désactivé." };
}

/* ------------------------------------------------------------------ */
/* Consultations                                                       */
/* ------------------------------------------------------------------ */

export async function saveConsultationAction(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  if (!coach.isAdmin) return { message: "Action réservée aux administrateurs." };
  if (id !== null && !isValid(zId, id)) return { message: INVALID };
  const clients = (await repo.clients.list()).map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}` }));
  const { data, errors } = parseConsultationForm(fd, await coachIds(coach), clients);
  if (!data) return { errors, message: "Vérifiez les champs signalés." };
  try {
    await saveConsultation(coach, id, data);
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: id ? "Consultation mise à jour." : "Consultation planifiée." };
}

/**
 * "Commencer une consultation": the consultation happens now. It is created
 * for today at the current time, its form (dossier) is opened, and the coach
 * lands on the form.
 */
export async function startConsultationAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  if (!coach.isAdmin) return { message: "Action réservée aux administrateurs." };
  const now = new Date();
  fd.set("date", toISODate(now));
  fd.set("time", `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
  fd.set("status", "scheduled");
  const clients = (await repo.clients.list()).map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}` }));
  const { data, errors } = parseConsultationForm(fd, await coachIds(coach), clients);
  if (!data) return { errors, message: "Vérifiez les champs signalés." };
  let id: string;
  try {
    id = await saveConsultation(coach, null, data);
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  try {
    await openDossier(coach, id);
  } catch (e) {
    return {
      message: `La consultation est créée, mais le formulaire n’a pas pu s’ouvrir : ${toMessage(e)} Ouvrez-le depuis la liste.`,
    };
  }
  redirect(`/insights/consultations/${id}/dossier`);
}

/** "Faire le checking": opens the client's checking form, started now or already in progress. */
export async function startCheckingAction(clientId: string): Promise<FormState> {
  const coach = await requireCoach();
  if (!coach.isAdmin) return { message: "Action réservée aux administrateurs." };
  if (!isValid(zId, clientId)) return { message: INVALID };
  let id: string;
  try {
    id = await startChecking(coach, await clientForCoach(coach, clientId));
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  redirect(`/insights/consultations/${id}/dossier`);
}

export async function setConsultationStatusAction(id: string, status: ConsultationStatus): Promise<FormState> {
  const coach = await requireCoach();
  if (!coach.isAdmin) return { message: "Action réservée aux administrateurs." };
  if (!isValid(zId, id) || !["scheduled", "completed", "cancelled"].includes(status)) return { message: "Statut invalide." };
  try {
    await setConsultationStatus(coach, id, status);
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  return { ok: true };
}

/**
 * A coach answers the payment of a consultation booked online: received,
 * not received, insufficient (with the amount received) or back to "to verify".
 */
export async function reviewConsultationPaymentAction(id: string, decision: PaymentDecision, amountReceived?: number): Promise<FormState> {
  const coach = await requireCoach();
  if (!coach.isAdmin) return { message: "Action réservée aux administrateurs." };
  if (!isValid(zId, id) || !["paid", "rejected", "insufficient", "undo"].includes(decision)) return { message: "Action invalide." };
  if (amountReceived !== undefined && !isValid(zAmount, amountReceived)) return { message: "Montant invalide." };
  try {
    await reviewConsultationPayment(coach, id, decision, amountReceived);
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

/** Notifications are shared: a coach only touches those they can see. */
const visibleNotificationIds = async (coach: Coach) => new Set((await listNotifications(coach)).map((n) => n.id));

export async function markNotificationReadAction(id: string) {
  const coach = await requireCoach();
  if (!isValid(zId, id)) return;
  if ((await visibleNotificationIds(coach)).has(id)) await markNotificationRead(id);
  invalidate();
}

export async function markAllNotificationsReadAction() {
  const coach = await requireCoach();
  await markAllNotificationsRead(await visibleNotificationIds(coach));
  invalidate();
}

/** Marks the notification as read, then opens the client's profile. */
export async function openNotificationAction(id: string) {
  const coach = await requireCoach();
  if (!isValid(zId, id)) redirect("/insights/notifications");
  const n = (await visibleNotificationIds(coach)).has(id) ? await markNotificationRead(id) : null;
  invalidate();
  redirect(n ? `/insights/clients/${n.clientId}` : "/insights/notifications");
}

/* ------------------------------------------------------------------ */
/* End-of-pack recaps                                                  */
/* ------------------------------------------------------------------ */

export async function signRecapAsCoachAction(packId: string): Promise<FormState> {
  const coach = await requireCoach();
  if (!isValid(zId, packId)) return { ok: false, message: INVALID };
  const pack = await repo.packs.get(packId);
  const denied = pack ? await onClient(coach, pack.clientId) : "Bilan introuvable.";
  if (denied) return { ok: false, message: denied };
  try {
    await signRecapAsCoach(coach, packId);
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Bilan signé. Il est maintenant complet." };
}

/* ------------------------------------------------------------------ */
/* Coaches (admins only)                                               */
/* ------------------------------------------------------------------ */

export async function createCoachAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  try {
    assertAdmin(coach);
    await createCoach(coach, {
      name: String(fd.get("name") ?? ""),
      title: String(fd.get("title") ?? ""),
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
    });
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Coach ajouté. Il peut se connecter avec son e-mail et ce mot de passe." };
}

export async function setCoachActiveAction(coachId: string, active: boolean): Promise<FormState> {
  const coach = await requireCoach();
  if (!isValid(zId, coachId) || typeof active !== "boolean") return { ok: false, message: INVALID };
  try {
    await setCoachActive(coach, coachId, active);
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: active ? "Accès du coach réactivé." : "Accès du coach désactivé." };
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export async function updateProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const name = String(fd.get("name") ?? "").trim();
  const title = String(fd.get("title") ?? "").trim();
  const errors: FieldErrors = {};
  if (name.length < 2 || name.length > 60) errors.name = "Entre 2 et 60 caractères.";
  if (title.length > 60) errors.title = "60 caractères maximum.";
  if (Object.keys(errors).length) return { errors };
  await repo.coaches.update(coach.id, { name, title });
  invalidate();
  return { ok: true, message: "Profil enregistré." };
}

export async function changePasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireCoach();
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  const errors: FieldErrors = {};
  if (password.length < 8) errors.password = "Au moins 8 caractères.";
  else if (password.length > 72) errors.password = "72 caractères maximum.";
  if (confirm !== password) errors.confirm = "Les deux mots de passe ne correspondent pas.";
  if (Object.keys(errors).length) return { errors };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { errors: { password: "C’est déjà votre mot de passe actuel." } };
    if (error.code === "weak_password") return { errors: { password: "Mot de passe trop faible." } };
    console.error("[PAF Insights]", error);
    return { message: "Impossible de modifier le mot de passe. Réessayez." };
  }
  return { ok: true, message: "Mot de passe modifié." };
}
