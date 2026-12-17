import "server-only";
import { randomBytes } from "node:crypto";
import { repo } from "../data";
import type { PaymentMethod, PaymentStatus } from "../types";
import { assertReferenceFree } from "@/lib/finance/reference";
import { paymentLabel } from "@/lib/payment";
import { formatDate } from "../domain/dates";
import { ServiceError } from "./errors";
import { BOOKING_WINDOW_DAYS, addDaysISO, dakarNow, openSlots, slotKey } from "@/lib/consultation-slots";

/** How many upcoming online bookings one phone number may hold at once. */
const MAX_UPCOMING_PER_PHONE = 2;

/** Slots already taken by a scheduled consultation, from today on, as `"YYYY-MM-DD HH:MM"`. */
export async function takenConsultationSlots(): Promise<string[]> {
  const { date: today } = dakarNow();
  const end = addDaysISO(today, BOOKING_WINDOW_DAYS);
  return (await repo.consultations.list())
    .filter((c) => c.status === "scheduled" && c.date >= today && c.date < end)
    .map((c) => slotKey(c.date, c.time));
}

export type PublicBookingInput = {
  /** Consultation title, e.g. "Consultation diastasis" (matches the dashboard types). */
  type: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  reason: string;
  date: string;
  time: string;
  paymentMethod: PaymentMethod;
};

const digits = (phone: string) => phone.replace(/\D/g, "");

/**
 * A visitor books a general consultation on the website. The slot is
 * checked against the weekly schedule and existing consultations; the
 * database also refuses two scheduled consultations on the same slot.
 */
export async function bookPublicConsultation(input: PublicBookingInput) {
  const now = dakarNow();
  return repo.transaction(async (tx) => {
    const all = await tx.consultations.list();
    const upcoming = all.filter((c) => c.status === "scheduled" && c.date >= now.date);

    const taken = new Set(upcoming.map((c) => slotKey(c.date, c.time)));
    if (!openSlots(input.date, now, taken).includes(input.time))
      throw new ServiceError("Ce créneau n’est plus disponible. Choisissez un autre horaire.");

    const phoneDigits = digits(input.phone);
    const samePhone = upcoming.filter((c) => digits(c.notes).includes(phoneDigits)).length;
    if (samePhone >= MAX_UPCOMING_PER_PHONE)
      throw new ServiceError(
        "Vous avez déjà des consultations réservées avec ce numéro. Contactez-nous sur WhatsApp pour en ajouter une.",
      );

    // The general consultation is led by the doctor (Dr Aroua).
    const coaches = await tx.coaches.list();
    const doctor = coaches.find((c) => /aroua/i.test(c.name)) ?? coaches[0];
    if (!doctor) throw new Error("Aucun professionnel n’est configuré.");

    const clientName = `${input.firstName} ${input.lastName}`;
    const stamp = new Date().toISOString();
    const notes = [
      "Réservation en ligne (site web).",
      `Téléphone : ${input.phone}`,
      input.email && `E-mail : ${input.email}`,
      input.reason && `Motif : ${input.reason}`,
    ]
      .filter(Boolean)
      .join("\n");

    const created = await tx.consultations.create({
      clientId: null,
      clientName,
      type: input.type,
      date: input.date,
      time: input.time,
      professionalId: doctor.id,
      status: "scheduled",
      notes,
      paymentStatus: "pending",
      paymentMethod: input.paymentMethod,
      paymentReference: null,
      paidAt: null,
      // Long random secret: the booking link is the client's only key.
      accessToken: randomBytes(24).toString("base64url"),
      createdAt: stamp,
      updatedAt: stamp,
    });
    await tx.activity.create({
      type: "consultation_created",
      clientId: null,
      coachId: doctor.id,
      message: `Réservation en ligne : ${input.type.toLowerCase()} avec ${clientName} le ${formatDate(input.date)} à ${input.time}.`,
      createdAt: stamp,
    });
    return { token: created.accessToken! };
  });
}

/** What the client sees on their booking page (no internal notes). */
export type PublicBookingView = {
  type: string;
  firstName: string;
  date: string;
  time: string;
  cancelled: boolean;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
  /** FCFA received so far, when the payment was found insufficient. */
  amountReceived: number | null;
};

const TOKEN = /^[A-Za-z0-9_-]{32}$/;

export async function getPublicBooking(token: string): Promise<PublicBookingView | null> {
  if (!TOKEN.test(token)) return null;
  const c = await repo.consultations.findByAccessToken(token);
  if (!c) return null;
  return {
    type: c.type,
    firstName: c.clientName.split(" ")[0],
    date: c.date,
    time: c.time,
    cancelled: c.status === "cancelled",
    paymentStatus: c.paymentStatus,
    paymentMethod: c.paymentMethod,
    paymentReference: c.paymentReference,
    amountReceived: c.paymentAmountReceived ?? null,
  };
}

/** The client declares their payment by giving the transaction reference. */
export async function declarePayment(token: string, method: PaymentMethod, reference: string) {
  if (!TOKEN.test(token)) throw new ServiceError("Réservation introuvable.");
  return repo.transaction(async (tx) => {
    const c = await tx.consultations.findByAccessToken(token);
    if (!c) throw new ServiceError("Réservation introuvable.");
    if (c.status === "cancelled") throw new ServiceError("Cette réservation a été annulée. Contactez-nous sur WhatsApp.");
    if (c.paymentStatus === "paid") return;
    await assertReferenceFree(method, reference, c.id);
    await tx.consultations.update(c.id, { paymentStatus: "submitted", paymentMethod: method, paymentReference: reference });
    // After "insuffisant" the new reference is for the rest; after "non reçu", a new try.
    const context =
      c.paymentStatus === "insufficient" ? " pour le reste du montant" : c.paymentStatus === "rejected" ? " après « paiement non reçu »" : "";
    await tx.activity.create({
      type: "consultation_updated",
      clientId: c.clientId,
      coachId: c.professionalId,
      message: `Paiement à vérifier : ${c.clientName} déclare avoir payé${context} par ${paymentLabel(method)} (réf. ${reference}).`,
      createdAt: new Date().toISOString(),
    });
  });
}
