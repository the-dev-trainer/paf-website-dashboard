"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/insights/auth/dal";
import { repo } from "@/lib/insights/data";
import { isISODate, todayISO } from "@/lib/insights/domain/dates";
import { MAX_PACK_SESSIONS } from "@/lib/insights/domain/packs";
import { createClient, renewPack, updateClient } from "@/lib/insights/services/clients";
import { saveConsultation, setConsultationStatus } from "@/lib/insights/services/consultations";
import { ServiceError } from "@/lib/insights/services/errors";
import { markAllNotificationsRead, markNotificationRead, notificationMessage } from "@/lib/insights/services/notifications";
import { recordSession, voidSession } from "@/lib/insights/services/sessions";
import { parseClientForm, parseConsultationForm, type FieldErrors } from "@/lib/insights/services/validation";
import type { ConsultationStatus } from "@/lib/insights/types";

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

const coachIds = async () => (await repo.coaches.list()).map((c) => c.id);

/* ------------------------------------------------------------------ */
/* Clients                                                             */
/* ------------------------------------------------------------------ */

export async function createClientAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const { data, errors } = parseClientForm(fd, await coachIds());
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
  const { data, errors } = parseClientForm(fd, await coachIds());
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
};

export async function recordSessionAction(input: {
  clientId: string;
  packId: string;
  requestId: string;
  performedOn: string;
}): Promise<RecordState> {
  const coach = await requireCoach();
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
  try {
    await voidSession(coach, { sessionId: String(fd.get("sessionId") ?? ""), reason: String(fd.get("reason") ?? "") });
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: "Séance corrigée. Le compteur du pack a été mis à jour." };
}

/* ------------------------------------------------------------------ */
/* Consultations                                                       */
/* ------------------------------------------------------------------ */

export async function saveConsultationAction(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const clients = (await repo.clients.list()).map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}` }));
  const { data, errors } = parseConsultationForm(fd, await coachIds(), clients);
  if (!data) return { errors, message: "Vérifiez les champs signalés." };
  try {
    await saveConsultation(coach, id, data);
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: id ? "Consultation mise à jour." : "Consultation planifiée." };
}

export async function setConsultationStatusAction(id: string, status: ConsultationStatus): Promise<FormState> {
  const coach = await requireCoach();
  if (!["scheduled", "completed", "cancelled"].includes(status)) return { message: "Statut invalide." };
  try {
    await setConsultationStatus(coach, id, status);
  } catch (e) {
    return { message: toMessage(e) };
  }
  invalidate();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export async function markNotificationReadAction(id: string) {
  await requireCoach();
  await markNotificationRead(id);
  invalidate();
}

export async function markAllNotificationsReadAction() {
  await requireCoach();
  await markAllNotificationsRead();
  invalidate();
}

/** Marks the notification as read, then opens the client's profile. */
export async function openNotificationAction(id: string) {
  await requireCoach();
  const n = await markNotificationRead(id);
  invalidate();
  redirect(n ? `/insights/clients/${n.clientId}` : "/insights/notifications");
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

export async function resetDemoAction(): Promise<FormState> {
  await requireCoach();
  if (process.env.NODE_ENV === "production" && process.env.INSIGHTS_ALLOW_DEV_AUTH !== "true")
    return { message: "Indisponible en production." };
  await repo.reset();
  invalidate();
  return { ok: true, message: `Données de démonstration réinitialisées (${todayISO()}).` };
}
