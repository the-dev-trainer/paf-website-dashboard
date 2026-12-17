import "server-only";
import { repo } from "../data";
import { startPack, type PackSale } from "@/lib/finance/service";
import { planLabel } from "@/lib/packs";
import { packProgress } from "../domain/packs";
import type { Coach } from "../types";
import { ServiceError } from "./errors";
import { grantBirthdayGifts } from "./news";
import { syncClientLoginEmail } from "./client-access";
import { clientName, notifyThresholdCrossing } from "./notifications";
import type { ClientInput } from "./validation";

const stamp = () => new Date().toISOString();

/** The file, the first pack and what is due (or paid) are created together. */
export async function createClient(actor: Coach, input: ClientInput, sale: PackSale): Promise<string> {
  const all = await repo.clients.list();
  if (all.some((c) => c.email.toLowerCase() === input.email)) throw new ServiceError("Un client utilise déjà cette adresse e-mail.");
  const id = await startPack(actor, input, sale);
  await repo.activity.create({
    type: "client_created",
    clientId: id,
    coachId: actor.id,
    message: `Nouveau client : ${clientName(input)}, ${planLabel(sale.plan, sale.sessions).toLowerCase()}.`,
    createdAt: stamp(),
  });
  return id;
}

export async function updateClient(actor: Coach, clientId: string, input: ClientInput) {
  return repo.transaction(async (tx) => {
    const client = await tx.clients.get(clientId);
    if (!client) throw new ServiceError("Client introuvable.");
    const all = await tx.clients.list();
    if (all.some((c) => c.id !== clientId && c.email.toLowerCase() === input.email))
      throw new ServiceError("Un autre client utilise déjà cette adresse e-mail.");
    // The client space login follows the e-mail on the record.
    await syncClientLoginEmail(client, input.email);

    await tx.clients.update(clientId, {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      email: input.email,
      coachId: input.coachId,
      status: input.status,
      notes: input.notes,
      ...((client.birthDate ?? null) !== input.birthDate ? { birthDate: input.birthDate } : {}),
    });

    const pack = (await tx.packs.listByClient(clientId)).find((p) => p.status === "active");
    if (pack) {
      const sessions = await tx.sessions.list({ packId: pack.id });
      const before = packProgress(pack, sessions);
      // The form holds the sessions bought; those offered come on top.
      const total = input.totalSessions + (pack.giftSessions ?? 0);
      if (total < before.completed)
        throw new ServiceError(
          `Le pack ne peut pas compter moins de séances que celles déjà effectuées (${before.completed}).`,
        );
      const packChanged =
        pack.totalSessions !== total ||
        pack.startDate !== input.startDate ||
        pack.expiresAt !== input.expiresAt;
      if (packChanged) {
        const updated = await tx.packs.update(pack.id, {
          totalSessions: total,
          startDate: input.startDate,
          expiresAt: input.expiresAt,
        });
        await tx.activity.create({
          type: "pack_updated",
          clientId,
          coachId: actor.id,
          message: `Pack de ${clientName(input)} mis à jour : ${before.completed}/${total} séances.`,
          createdAt: stamp(),
        });
        const after = total - before.completed;
        await notifyThresholdCrossing(tx, updated, before.remaining, after);
      }
    }

    await tx.activity.create({
      type: "client_updated",
      clientId,
      coachId: actor.id,
      message: `Fiche de ${clientName(input)} modifiée.`,
      createdAt: stamp(),
    });
  });
}

/** Archives the current pack and starts a new one, keeping the full history. */
export async function renewPack(actor: Coach, clientId: string, sale: PackSale) {
  const client = await repo.clients.get(clientId);
  if (!client) throw new ServiceError("Client introuvable.");
  await startPack(actor, clientId, sale);
  // A birthday session may be waiting for this pack.
  await grantBirthdayGifts();
  await repo.activity.create({
    type: "pack_created",
    clientId,
    coachId: actor.id,
    message: `Nouveau ${planLabel(sale.plan, sale.sessions).toLowerCase()} pour ${clientName(client)}.`,
    createdAt: stamp(),
  });
}
