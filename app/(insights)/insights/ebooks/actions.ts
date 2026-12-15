"use server";

import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/insights/auth/dal";
import { ServiceError } from "@/lib/insights/services/errors";
import { REJECT_REASONS, type EbookRejectReason } from "@/lib/ebooks/model";
import {
  approveEbookPurchase,
  deleteEbook,
  rejectEbookPurchase,
  saveEbook,
  startEbookUpload,
  type EbookInput,
} from "@/lib/ebooks/service";

/**
 * "Validation des E-books": purchases to approve or reject, and the
 * catalogue. Admins only: every service function checks it again.
 */

export type ActionResult = { ok: boolean; message: string };

function toMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  console.error("[ebooks]", error);
  return "Une erreur inattendue est survenue. Réessayez dans un instant.";
}

const refresh = () => {
  revalidatePath("/insights", "layout");
  revalidatePath("/mon-programme", "layout");
  revalidatePath("/ebooks", "layout");
};

export async function approveEbookPurchaseAction(id: string): Promise<ActionResult> {
  const coach = await requireCoach();
  try {
    const r = await approveEbookPurchase(coach, id);
    refresh();
    return { ok: true, message: `Achat validé : ${r.member} peut télécharger « ${r.title} ». Un e-mail lui a été envoyé.` };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function rejectEbookPurchaseAction(id: string, reason: EbookRejectReason, amountReceived?: number): Promise<ActionResult> {
  const coach = await requireCoach();
  if (!REJECT_REASONS.some((r) => r.id === reason)) return { ok: false, message: "Choisissez le motif du refus." };
  try {
    const r = await rejectEbookPurchase(coach, id, reason, amountReceived);
    refresh();
    return { ok: true, message: `Achat refusé. ${r.member} a été prévenu par e-mail et peut renvoyer une référence.` };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function startEbookUploadAction(input: {
  kind: "pdf" | "cover";
  fileName: string;
  contentType: string;
}): Promise<{ ok: true; path: string; signedUrl: string } | { ok: false; message: string }> {
  const coach = await requireCoach();
  try {
    return { ok: true, ...(await startEbookUpload(coach, input)) };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

const clip = (s: unknown, max: number) => String(s ?? "").trim().slice(0, max);

export async function saveEbookAction(id: string | null, input: EbookInput): Promise<ActionResult> {
  const coach = await requireCoach();
  const pages = Number(input.pages);
  try {
    await saveEbook(coach, id, {
      title: clip(input.title, 120),
      slug: clip(input.slug, 60),
      tagline: clip(input.tagline, 200),
      description: clip(input.description, 5000),
      audience: clip(input.audience, 1500),
      objectives: clip(input.objectives, 1500),
      pages: Number.isInteger(pages) && pages > 0 && pages < 5000 ? pages : null,
      published: input.published === true,
      coverPath: input.coverPath || undefined,
      pdfPath: input.pdfPath || undefined,
    });
    refresh();
    return { ok: true, message: id ? "E-book enregistré." : "E-book ajouté au catalogue." };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}

export async function deleteEbookAction(id: string): Promise<ActionResult> {
  const coach = await requireCoach();
  try {
    await deleteEbook(coach, id);
    refresh();
    return { ok: true, message: "E-book supprimé." };
  } catch (e) {
    return { ok: false, message: toMessage(e) };
  }
}
