"use server";

import { z } from "zod";
import { INVALID, isValid, parsed, zId, zSlug } from "@/lib/validation";
import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/insights/auth/dal";
import { ServiceError } from "@/lib/insights/services/errors";
import { formatLongDate } from "@/lib/programmes/model";
import {
  confirmPayment,
  deleteVideo,
  moveVideo,
  rejectPayment,
  saveVideo,
  startVideoUpload,
  updateVideo,
} from "@/lib/programmes/service";

export type ActionResult = { ok: boolean; message: string };

function toMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  console.error("[programmes]", error);
  return "Une erreur inattendue est survenue. Réessayez dans un instant.";
}

const zMonth = z.number().int().min(1).max(24);
const videoUpload = z.object({ slug: zSlug, month: zMonth, fileName: z.string().min(1).max(255), contentType: z.string().max(100) });
const videoText = z.object({ title: z.string().max(500), description: z.string().max(10000) });
const videoInput = videoText.extend({
  slug: zSlug,
  month: zMonth,
  // "<slug>/mois-<n>/<uuid>.<ext>", as startVideoUpload made it.
  path: z.string().regex(/^[a-z0-9-]+\/mois-\d{1,2}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/),
});

const refresh = () => {
  revalidatePath("/insights", "layout");
  revalidatePath("/mon-programme", "layout");
};

export async function confirmProgrammePaymentAction(paymentId: string): Promise<ActionResult> {
  const coach = await requireCoach();
  if (!isValid(zId, paymentId)) return { ok: false, message: INVALID };
  try {
    const r = await confirmPayment(coach, paymentId);
    refresh();
    return { ok: true, message: `Paiement confirmé : ${r.member} a accès jusqu’au ${formatLongDate(r.until)}. Un e-mail lui a été envoyé.` };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function rejectProgrammePaymentAction(paymentId: string): Promise<ActionResult> {
  const coach = await requireCoach();
  if (!isValid(zId, paymentId)) return { ok: false, message: INVALID };
  try {
    const r = await rejectPayment(coach, paymentId);
    refresh();
    return { ok: true, message: `Paiement refusé. ${r.member} a été prévenu par e-mail et peut renvoyer une référence.` };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function startVideoUploadAction(input: {
  slug: string;
  month: number;
  fileName: string;
  contentType: string;
}): Promise<{ ok: true; path: string; signedUrl: string } | { ok: false; message: string }> {
  const coach = await requireCoach();
  const data = parsed(videoUpload, input);
  if (!data) return { ok: false, message: INVALID };
  try {
    return { ok: true, ...(await startVideoUpload(coach, data)) };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function saveVideoAction(input: {
  slug: string;
  month: number;
  title: string;
  description: string;
  path: string;
}): Promise<ActionResult> {
  const coach = await requireCoach();
  const data = parsed(videoInput, input);
  if (!data) return { ok: false, message: INVALID };
  input = data;
  try {
    await saveVideo(coach, {
      ...input,
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 2000),
    });
    refresh();
    return { ok: true, message: "Vidéo ajoutée." };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function updateVideoAction(id: string, input: { title: string; description: string }): Promise<ActionResult> {
  const coach = await requireCoach();
  const data = parsed(videoText, input);
  if (!isValid(zId, id) || !data) return { ok: false, message: INVALID };
  input = data;
  try {
    await updateVideo(coach, id, {
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 2000),
    });
    refresh();
    return { ok: true, message: "Vidéo modifiée." };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function deleteVideoAction(id: string): Promise<ActionResult> {
  const coach = await requireCoach();
  if (!isValid(zId, id)) return { ok: false, message: INVALID };
  try {
    await deleteVideo(coach, id);
    refresh();
    return { ok: true, message: "Vidéo supprimée." };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function moveVideoAction(id: string, direction: -1 | 1): Promise<ActionResult> {
  const coach = await requireCoach();
  if (!isValid(zId, id)) return { ok: false, message: INVALID };
  try {
    await moveVideo(coach, id, direction === -1 ? -1 : 1);
    refresh();
    return { ok: true, message: "" };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}
