"use server";

import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/insights/auth/dal";
import { finalizeDossier, openDossier, reopenDossier, saveDossierAnswers, sendReport } from "@/lib/insights/services/dossiers";
import { ServiceError } from "@/lib/insights/services/errors";

/**
 * The consultation dossier and its compte rendu. Consultations are for admins
 * only (Coach Alioune, Coach Aroua): every action checks it again.
 */

export type DossierResult = { ok: boolean; message?: string; savedAt?: string };

function toMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  console.error("[PAF Insights · dossier]", error);
  return "Une erreur inattendue est survenue. Réessayez dans un instant.";
}

async function admin() {
  const coach = await requireCoach();
  if (!coach.isAdmin) throw new ServiceError("Action réservée aux administrateurs.");
  return coach;
}

const invalidate = () => revalidatePath("/insights", "layout");

/** Creates the dossier of a consultation (pre-filled) if it does not exist yet. */
export async function openDossierAction(consultationId: string): Promise<DossierResult> {
  try {
    await openDossier(await admin(), consultationId);
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true };
}

/** Autosave: called a moment after each change. Does not re-render the dashboard. */
export async function saveDossierAction(dossierId: string, answers: unknown): Promise<DossierResult> {
  try {
    await admin();
    return { ok: true, savedAt: await saveDossierAnswers(dossierId, answers) };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function finalizeDossierAction(dossierId: string, answers: unknown): Promise<DossierResult> {
  try {
    await finalizeDossier(await admin(), dossierId, answers);
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true };
}

export async function reopenDossierAction(dossierId: string): Promise<DossierResult> {
  try {
    await admin();
    await reopenDossier(dossierId);
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true };
}

export async function sendReportAction(consultationId: string, to: string): Promise<DossierResult> {
  let address: string;
  try {
    address = await sendReport(await admin(), consultationId, String(to ?? ""));
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
  invalidate();
  return { ok: true, message: `Compte rendu envoyé à ${address}.` };
}
