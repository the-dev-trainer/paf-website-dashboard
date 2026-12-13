"use server";

import { redirect } from "next/navigation";
import { isTime } from "@/lib/insights/domain/bookings";
import { isISODate } from "@/lib/insights/domain/dates";
import { ServiceError } from "@/lib/insights/services/errors";
import { bookPublicConsultation, declarePayment } from "@/lib/insights/services/public-booking";
import { isPaymentMethod } from "@/lib/payment";
import { consultations } from "@/lib/site";

export type BookingField = "firstName" | "lastName" | "phone" | "email" | "reason" | "slot" | "paymentMethod";

export type BookingState = {
  status: "idle" | "error";
  message?: string;
  errors?: Partial<Record<BookingField, string>>;
  /** Echo of what was typed, so the form keeps it after an error. */
  values?: Partial<Record<BookingField, string>>;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

export async function bookConsultation(_prev: BookingState, fd: FormData): Promise<BookingState> {
  const values = {
    firstName: text(fd, "firstName", 60),
    lastName: text(fd, "lastName", 60),
    phone: text(fd, "phone", 30),
    email: text(fd, "email", 120).toLowerCase(),
    reason: text(fd, "reason", 600),
    paymentMethod: text(fd, "paymentMethod", 20),
  };
  const date = text(fd, "date", 10);
  const time = text(fd, "time", 5);
  // Only consultations with a price can be booked online.
  const consultation = consultations.find((c) => c.slug === text(fd, "consultation", 40) && c.price);
  if (!consultation) return { status: "error", message: "Consultation introuvable. Rechargez la page.", values };

  // Hidden field that people never fill: bots do. Send them away quietly.
  if (text(fd, "website", 200)) redirect("/");

  const errors: BookingState["errors"] = {};
  if (!values.firstName) errors.firstName = "Indiquez votre prénom.";
  if (!values.lastName) errors.lastName = "Indiquez votre nom.";
  const phoneDigits = values.phone.replace(/\D/g, "");
  if (phoneDigits.length < 8 || phoneDigits.length > 15 || !/^[+\d\s().-]+$/.test(values.phone))
    errors.phone = "Indiquez un numéro de téléphone valide.";
  if (values.email && !EMAIL.test(values.email)) errors.email = "Cette adresse e-mail n’est pas valide.";
  if (!isISODate(date) || !isTime(time)) errors.slot = "Choisissez une date et un horaire.";
  if (!isPaymentMethod(values.paymentMethod)) errors.paymentMethod = "Choisissez Wave ou Orange Money.";
  if (Object.keys(errors).length)
    return { status: "error", message: "Vérifiez les champs indiqués.", errors, values };

  let token: string;
  try {
    ({ token } = await bookPublicConsultation({
      ...values,
      type: consultation.title,
      paymentMethod: values.paymentMethod as "wave" | "orange_money",
      date,
      time,
    }));
  } catch (e) {
    if (e instanceof ServiceError)
      return { status: "error", message: e.message, errors: { slot: e.message }, values };
    console.error("[booking]", e);
    return {
      status: "error",
      message: "La réservation n’a pas pu être enregistrée. Réessayez ou contactez-nous sur WhatsApp.",
      values,
    };
  }
  // The booking page shows how to pay, then the payment status.
  redirect(`/consultations/reservation/${token}`);
}

export type PaymentState = { status: "idle" | "error"; message?: string; reference?: string };

/** The client gives the reference of their Wave / Orange Money transaction. */
export async function declarePaymentAction(token: string, _prev: PaymentState, fd: FormData): Promise<PaymentState> {
  const method = text(fd, "paymentMethod", 20);
  const reference = text(fd, "reference", 60);
  if (!isPaymentMethod(method)) return { status: "error", message: "Choisissez Wave ou Orange Money.", reference };
  if (!/^[A-Za-z0-9 ._:/-]{4,60}$/.test(reference))
    return { status: "error", message: "Saisissez la référence de la transaction (lettres et chiffres).", reference };
  try {
    await declarePayment(token, method, reference);
  } catch (e) {
    if (e instanceof ServiceError) return { status: "error", message: e.message, reference };
    console.error("[payment]", e);
    return { status: "error", message: "L’envoi n’a pas abouti. Réessayez ou contactez-nous sur WhatsApp.", reference };
  }
  redirect(`/consultations/reservation/${token}`);
}
