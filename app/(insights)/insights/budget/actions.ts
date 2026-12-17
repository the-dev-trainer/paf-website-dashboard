"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { METHODS } from "@/lib/finance/model";
import {
  addExpenseCategory,
  addOtherIncome,
  cancelRegistration,
  changePayment,
  confirmPayment,
  decideAppointment,
  deleteExpense,
  removeExpenseCategory,
  saveExpense,
  saveReferralSettings,
  setPremiumPrice,
  startReceiptUpload,
} from "@/lib/finance/service";
import { decideCollaborator, payCollaborator } from "@/lib/collaborators/service";
import { requireCoach } from "@/lib/insights/auth/dal";
import { ServiceError } from "@/lib/insights/services/errors";
import type { Coach } from "@/lib/insights/types";
import { formatPrice } from "@/lib/site";
import { INVALID, zId } from "@/lib/validation";

/**
 * Registrations, payments, expenses, referrals and collaborators. Admins only: checked here
 * and again in every service function. Amounts and dates are validated here,
 * then by the database.
 */

export type ActionResult = { ok: boolean; message: string };

async function admin<T>(schema: z.ZodType<T>, input: unknown, run: (actor: Coach, data: T) => Promise<string>): Promise<ActionResult> {
  const actor = await requireCoach();
  if (!actor.isAdmin) return { ok: false, message: "Action réservée aux administrateurs." };
  const r = schema.safeParse(input);
  // Messages written below are in French; Zod's own ones are not shown.
  if (!r.success) return { ok: false, message: r.error.issues[0]?.message.endsWith(".") ? r.error.issues[0].message : INVALID };
  try {
    const message = await run(actor, r.data);
    revalidatePath("/insights", "layout");
    return { ok: true, message };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, message: e.message };
    console.error("[finance]", e);
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez dans un instant." };
  }
}

const zMethod = z.enum(METHODS.map((m) => m.id), "Choisissez un moyen de paiement.");
const zDay = z.iso.date("Indiquez une date.");
const zMoney = z.number("Indiquez un montant.").int("Le montant doit être un nombre entier.").min(1, "Indiquez un montant.").max(100_000_000, "Ce montant est trop élevé.");
const zRef = z.string().trim().max(60, "La référence est trop longue.");

const confirmInput = z
  .object({ id: zId, method: zMethod, reference: zRef, paidOn: zDay, coachId: zId.nullable() })
  // Mobile money always has a reference: it is what stops a payment being counted twice.
  .refine((v) => !["wave", "orange_money"].includes(v.method) || v.reference.length >= 4, "Indiquez la référence de la transaction.");

export async function confirmPaymentAction(input: z.input<typeof confirmInput>) {
  return admin(confirmInput, input, async (actor, { id, ...data }) => {
    const { name } = await confirmPayment(actor, id, data);
    return `Paiement de ${name} vérifié.`;
  });
}

const changeInput = z.object({ id: zId, action: z.enum(["reject", "undo", "cancel"]), reason: z.string().trim().max(300).default("") });
export async function changePaymentAction(input: z.input<typeof changeInput>) {
  return admin(changeInput, input, async (actor, v) => {
    await changePayment(actor, v.id, v.action, v.reason);
    return v.action === "reject" ? "Paiement refusé." : v.action === "undo" ? "Paiement remis en attente." : "Paiement annulé.";
  });
}

const priceInput = z.object({ id: zId, price: zMoney });
export async function setPremiumPriceAction(input: z.input<typeof priceInput>) {
  return admin(priceInput, input, async (actor, v) => {
    await setPremiumPrice(actor, v.id, v.price);
    return `Tarif fixé à ${formatPrice(v.price)}.`;
  });
}

export async function cancelRegistrationAction(id: string) {
  return admin(zId, id, async (actor, v) => {
    await cancelRegistration(actor, v);
    return "Inscription annulée.";
  });
}

const appointmentInput = z.object({ id: zId, accept: z.boolean() });
export async function decideAppointmentAction(input: z.input<typeof appointmentInput>) {
  return admin(appointmentInput, input, async (actor, v) => {
    const { mailed } = await decideAppointment(actor, v.id, v.accept);
    const what = v.accept ? "Rendez-vous confirmé." : "Rendez-vous refusé.";
    return mailed ? `${what} Le client est prévenu par e-mail.` : `${what} L’e-mail n’est pas parti : prévenez le client.`;
  });
}

const expenseInput = z.object({
  id: zId.nullable(),
  label: z.string().trim().min(2, "Donnez un nom à la dépense.").max(160, "Le nom est trop long."),
  categoryId: z.uuid("Choisissez une catégorie."),
  amount: zMoney,
  spentOn: zDay,
  method: zMethod,
  requestId: zId,
  receiptPath: z.string().regex(/^[0-9a-f-]{36}\.(pdf|jpg|jpeg|png|webp)$/).nullable(),
  receiptName: z.string().max(200).nullable(),
});
export async function saveExpenseAction(input: z.input<typeof expenseInput>) {
  return admin(expenseInput, input, async (actor, { id, ...data }) => {
    await saveExpense(actor, id, data);
    return id ? "Dépense modifiée." : "Dépense ajoutée.";
  });
}

export async function deleteExpenseAction(id: string) {
  return admin(zId, id, async (actor, v) => {
    await deleteExpense(actor, v);
    return "Dépense supprimée.";
  });
}

const receiptInput = z.object({ fileName: z.string().min(1).max(255), contentType: z.string().max(100) });
export async function startReceiptUploadAction(
  input: z.input<typeof receiptInput>,
): Promise<{ ok: true; path: string; signedUrl: string } | { ok: false; message: string }> {
  let upload: { path: string; signedUrl: string } | null = null;
  const r = await admin(receiptInput, input, async (actor, v) => {
    upload = await startReceiptUpload(actor, v.fileName, v.contentType);
    return "";
  });
  return r.ok && upload ? { ok: true, ...(upload as { path: string; signedUrl: string }) } : { ok: false, message: r.message };
}

const zCategory = z.string().trim().min(2, "Donnez un nom à la catégorie.").max(60, "Le nom est trop long.");
export async function addCategoryAction(name: string) {
  return admin(zCategory, name, async (actor, v) => {
    await addExpenseCategory(actor, v);
    return "Catégorie ajoutée.";
  });
}
export async function removeCategoryAction(id: string) {
  return admin(zId, id, async (actor, v) => {
    await removeExpenseCategory(actor, v);
    return "Catégorie supprimée.";
  });
}

const incomeInput = z
  .object({
    label: z.string().trim().min(2, "Indiquez le service.").max(120, "Le nom est trop long."),
    payer: z.string().trim().max(120),
    clientId: zId.nullable(),
    amount: zMoney,
    method: zMethod,
    reference: zRef,
    paidOn: zDay,
  })
  .refine((v) => v.clientId || v.payer.length >= 2, "Indiquez le nom du client.")
  .refine((v) => !["wave", "orange_money"].includes(v.method) || v.reference.length >= 4, "Indiquez la référence de la transaction.");
export async function addIncomeAction(input: z.input<typeof incomeInput>) {
  return admin(incomeInput, input, async (actor, v) => {
    await addOtherIncome(actor, v);
    return "Revenu ajouté.";
  });
}

const zDiscount = z.number("Indiquez un montant.").int().min(0, "Indiquez un montant.").max(150_000, "Ce montant est trop élevé.");
const referralInput = z.object({
  enabled: z.boolean(),
  rewards: z.object({ standard: zDiscount, gold: zDiscount, premium: zDiscount }),
  maxDiscount: zDiscount,
  newClientDiscount: zDiscount,
  maxReferrals: z.number("Indiquez un nombre.").int().min(1, "Indiquez un nombre.").max(1000, "Ce nombre est trop élevé."),
  scope: z.enum(["client", "global"]),
});
export async function saveReferralSettingsAction(input: z.input<typeof referralInput>) {
  return admin(referralInput, input, async (actor, v) => {
    await saveReferralSettings(actor, v);
    return "Règles de parrainage enregistrées.";
  });
}

const decisionInput = z.object({ id: zId, active: z.boolean() });
export async function decideCollaboratorAction(input: z.input<typeof decisionInput>) {
  return admin(decisionInput, input, async (actor, v) => {
    await decideCollaborator(actor, v.id, v.active);
    revalidatePath("/(insights)/espace-collaborateur/(espace)", "layout");
    return v.active ? "Code promo activé." : "Code promo désactivé.";
  });
}

const payoutInput = z.object({ id: zId, amount: zMoney, method: zMethod, paidOn: zDay, requestId: zId });
export async function payCollaboratorAction(input: z.input<typeof payoutInput>) {
  return admin(payoutInput, input, async (actor, v) => {
    await payCollaborator(actor, v);
    revalidatePath("/(insights)/espace-collaborateur/(espace)", "layout");
    return "Versement enregistré dans les dépenses.";
  });
}
