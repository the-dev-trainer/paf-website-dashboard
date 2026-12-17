import "server-only";
import { repo } from "../data";
import { formatDate } from "../domain/dates";
import type { InsightsRepository } from "../data";
import type { Coach, Consultation, ConsultationStatus } from "../types";
import { consultationPrice } from "@/lib/payment";
import { formatPrice } from "@/lib/site";
import { ServiceError } from "./errors";
import type { ConsultationInput } from "./validation";

const stamp = () => new Date().toISOString();

const STATUS_LABEL: Record<ConsultationStatus, string> = {
  scheduled: "planifiée",
  completed: "effectuée",
  cancelled: "annulée",
};

export async function saveConsultation(actor: Coach, id: string | null, input: ConsultationInput) {
  return repo.transaction(async (tx) => {
    if (id) {
      const existing = await tx.consultations.get(id);
      if (!existing) throw new ServiceError("Consultation introuvable.");
      await tx.consultations.update(id, input);
      await tx.activity.create({
        type: "consultation_updated",
        clientId: input.clientId,
        coachId: actor.id,
        message: `Consultation du ${formatDate(input.date)} avec ${input.clientName} mise à jour (${STATUS_LABEL[input.status]}).`,
        createdAt: stamp(),
      });
      return id;
    }
    const created = await tx.consultations.create({
      ...input,
      paymentStatus: "none",
      paymentMethod: null,
      paymentReference: null,
      paidAt: null,
      accessToken: null,
      createdAt: stamp(),
      updatedAt: stamp(),
    });
    await tx.activity.create({
      type: "consultation_created",
      clientId: input.clientId,
      coachId: actor.id,
      message: `Consultation planifiée : ${input.type.toLowerCase()} avec ${input.clientName} le ${formatDate(input.date)}.`,
      createdAt: stamp(),
    });
    return created.id;
  });
}

/**
 * What a coach answers to the payment of an online booking:
 *   paid          received, the full price
 *   rejected      nothing received with that reference
 *   insufficient  less than the price received (`amountReceived`, FCFA)
 *   undo          back to "to verify" (or "pending" without a reference)
 * The client sees the answer on their booking page.
 */
export type PaymentDecision = "paid" | "rejected" | "insufficient" | "undo";

export async function reviewConsultationPayment(actor: Coach, id: string, decision: PaymentDecision, amountReceived?: number) {
  return repo.transaction(async (tx) => {
    const c = await tx.consultations.get(id);
    if (!c) throw new ServiceError("Consultation introuvable.");
    if (c.paymentStatus === "none") throw new ServiceError("Cette consultation n’a pas de paiement en ligne.");
    const price = consultationPrice(c.type);
    const when = `${c.clientName} (${formatDate(c.date)})`;

    if (decision === "paid") {
      if (c.paymentStatus === "paid") return;
      await tx.consultations.update(id, { paymentStatus: "paid", paidAt: stamp(), paymentAmountReceived: price ?? null });
      return log(tx, actor, c, `Paiement reçu pour la consultation de ${when}.`);
    }
    if (decision === "rejected") {
      await tx.consultations.update(id, { paymentStatus: "rejected", paidAt: null });
      return log(tx, actor, c, `Paiement non reçu pour ${when}${c.paymentReference ? ` (réf. ${c.paymentReference})` : ""}.`);
    }
    if (decision === "insufficient") {
      if (!price) throw new ServiceError("Le tarif de cette consultation est inconnu.");
      if (amountReceived === undefined || !Number.isInteger(amountReceived) || amountReceived < 0 || amountReceived >= price)
        throw new ServiceError(`Indiquez le montant reçu, entre 0 et ${formatPrice(price - 1)}.`);
      await tx.consultations.update(id, { paymentStatus: "insufficient", paidAt: null, paymentAmountReceived: amountReceived });
      return log(tx, actor, c, `Paiement insuffisant pour ${when} : ${formatPrice(amountReceived)} reçus sur ${formatPrice(price)}.`);
    }
    // undo
    await tx.consultations.update(id, { paymentStatus: c.paymentReference ? "submitted" : "pending", paidAt: null });
    return log(tx, actor, c, `Paiement de ${when} remis en attente.`);
  });
}

function log(tx: InsightsRepository, actor: Coach, c: Consultation, message: string) {
  return tx.activity.create({ type: "consultation_updated", clientId: c.clientId, coachId: actor.id, message, createdAt: stamp() });
}

export async function setConsultationStatus(actor: Coach, id: string, status: ConsultationStatus) {
  return repo.transaction(async (tx) => {
    const c = await tx.consultations.get(id);
    if (!c) throw new ServiceError("Consultation introuvable.");
    if (c.status === status) return;
    // Planning or finishing an appointment that was waiting (or refused) accepts it.
    const accept = status !== "cancelled" && c.approval !== undefined && c.approval !== "confirmed";
    await tx.consultations.update(id, accept ? { status, approval: "confirmed" } : { status });
    await tx.activity.create({
      type: "consultation_updated",
      clientId: c.clientId,
      coachId: actor.id,
      message: `Consultation du ${formatDate(c.date)} avec ${c.clientName} ${STATUS_LABEL[status]}.`,
      createdAt: stamp(),
    });
  });
}
