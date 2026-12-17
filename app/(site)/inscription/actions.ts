"use server";

import { redirect } from "next/navigation";
import type { PaymentState } from "@/app/(site)/consultations/actions";
import { bookRegistration, register, submitRegistrationPayment } from "@/lib/finance/service";
import { ServiceError } from "@/lib/insights/services/errors";
import { isPaymentMethod } from "@/lib/payment";
import { allowIp, TOO_MANY } from "@/lib/security/rate-limit";
import { BOT_CHECK_FAILED, verifyTurnstile } from "@/lib/security/turnstile";
import { fieldErrors, formValues, registrationSchema, slotSchema, zReference, zToken } from "@/lib/validation";

/**
 * Online registration to a pack. Nothing here marks anything as paid: the
 * client only sends a reference, an admin verifies it in the dashboard.
 */

export type RegistrationField = "plan" | "firstName" | "lastName" | "phone" | "email" | "birthDate" | "goals" | "code";
export type RegistrationState = {
  status: "idle" | "error";
  message?: string;
  errors?: Partial<Record<RegistrationField, string>>;
  /** Echo of what was typed, so the form keeps it after an error. */
  values?: Partial<Record<RegistrationField, string>>;
};

const FIELDS: RegistrationField[] = ["plan", "firstName", "lastName", "phone", "email", "birthDate", "goals", "code"];
const RETRY = "L’envoi n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.";

export async function registerAction(_prev: RegistrationState, fd: FormData): Promise<RegistrationState> {
  const raw = formValues(fd);
  const values = Object.fromEntries(FIELDS.map((f) => [f, (raw[f] ?? "").slice(0, 600)]));
  // Hidden field that people never fill: bots do. Send them away quietly.
  if (raw.website) redirect("/");

  const input = registrationSchema.safeParse(raw);
  if (!input.success)
    return { status: "error", message: "Vérifiez les champs indiqués.", errors: fieldErrors<RegistrationField>(input.error), values };
  if (!(await allowIp("registration"))) return { status: "error", message: TOO_MANY, values };
  if (!(await verifyTurnstile(fd))) return { status: "error", message: BOT_CHECK_FAILED, values };

  let token: string;
  try {
    token = await register(input.data);
  } catch (e) {
    if (e instanceof ServiceError) {
      const about: RegistrationField | null = /code/i.test(e.message) ? "code" : /e-mail/.test(e.message) ? "email" : null;
      return { status: "error", message: e.message, errors: about ? { [about]: e.message } : undefined, values };
    }
    console.error("[registration]", e);
    return { status: "error", message: RETRY, values };
  }
  redirect(`/inscription/${token}`);
}

export async function payRegistrationAction(token: string, _prev: PaymentState, fd: FormData): Promise<PaymentState> {
  if (!zToken.safeParse(token).success) return { status: "error", message: "Lien d’inscription invalide." };
  if (!(await allowIp("paymentRef"))) return { status: "error", message: TOO_MANY };
  const { paymentMethod, reference: typed = "" } = formValues(fd);
  const reference = typed.trim().slice(0, 60);
  if (!isPaymentMethod(paymentMethod)) return { status: "error", message: "Choisissez Wave ou Orange Money.", reference };
  if (!zReference.safeParse(reference).success)
    return { status: "error", message: "Saisissez la référence de la transaction (lettres et chiffres).", reference };
  try {
    await submitRegistrationPayment(token, paymentMethod, reference);
  } catch (e) {
    if (e instanceof ServiceError) return { status: "error", message: e.message, reference };
    console.error("[registration payment]", e);
    return { status: "error", message: RETRY, reference };
  }
  redirect(`/inscription/${token}`);
}

export type SlotState = { status: "idle" | "error"; message?: string };

export async function bookSlotAction(token: string, _prev: SlotState, fd: FormData): Promise<SlotState> {
  if (!zToken.safeParse(token).success) return { status: "error", message: "Lien d’inscription invalide." };
  if (!(await allowIp("booking"))) return { status: "error", message: TOO_MANY };
  const slot = slotSchema.safeParse(formValues(fd));
  if (!slot.success) return { status: "error", message: "Choisissez une date et un horaire." };
  try {
    await bookRegistration(token, slot.data.date, slot.data.time);
  } catch (e) {
    if (e instanceof ServiceError) return { status: "error", message: e.message };
    console.error("[registration booking]", e);
    return { status: "error", message: RETRY };
  }
  redirect(`/inscription/${token}`);
}
