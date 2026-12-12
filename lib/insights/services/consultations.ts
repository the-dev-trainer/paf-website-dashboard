import "server-only";
import { repo } from "../data";
import { formatDate } from "../domain/dates";
import type { Coach, ConsultationStatus } from "../types";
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
    const created = await tx.consultations.create({ ...input, createdAt: stamp(), updatedAt: stamp() });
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

export async function setConsultationStatus(actor: Coach, id: string, status: ConsultationStatus) {
  return repo.transaction(async (tx) => {
    const c = await tx.consultations.get(id);
    if (!c) throw new ServiceError("Consultation introuvable.");
    if (c.status === status) return;
    await tx.consultations.update(id, { status });
    await tx.activity.create({
      type: "consultation_updated",
      clientId: c.clientId,
      coachId: actor.id,
      message: `Consultation du ${formatDate(c.date)} avec ${c.clientName} ${STATUS_LABEL[status]}.`,
      createdAt: stamp(),
    });
  });
}
