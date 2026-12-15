import "server-only";
import { repo } from "../data";
import { todayISO } from "../domain/dates";
import { packLabel, packProgress } from "../domain/packs";
import type { Coach } from "../types";
import { ServiceError } from "./errors";
import { syncClientLoginEmail } from "./client-access";
import { clientName, notifyThresholdCrossing } from "./notifications";
import type { ClientInput } from "./validation";

const stamp = () => new Date().toISOString();

export async function createClient(actor: Coach, input: ClientInput) {
  return repo.transaction(async (tx) => {
    const all = await tx.clients.list();
    if (all.some((c) => c.email.toLowerCase() === input.email)) throw new ServiceError("Un client utilise déjà cette adresse e-mail.");

    const client = await tx.clients.create({
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      email: input.email,
      coachId: input.coachId,
      status: input.status,
      notes: input.notes,
      userId: null,
      portalActive: false,
      createdAt: stamp(),
      updatedAt: stamp(),
    });
    await tx.packs.create({
      clientId: client.id,
      totalSessions: input.totalSessions,
      startDate: input.startDate,
      expiresAt: input.expiresAt,
      status: "active",
      recapClientSignedAt: null,
      recapCoachId: null,
      recapCoachSignedAt: null,
      createdAt: stamp(),
      updatedAt: stamp(),
    });
    await tx.activity.create({
      type: "client_created",
      clientId: client.id,
      coachId: actor.id,
      message: `Nouveau client : ${clientName(client)}, ${packLabel(input.totalSessions).toLowerCase()}.`,
      createdAt: stamp(),
    });
    return client;
  });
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
    });

    const pack = (await tx.packs.listByClient(clientId)).find((p) => p.status === "active");
    if (pack) {
      const sessions = await tx.sessions.list({ packId: pack.id });
      const before = packProgress(pack, sessions);
      if (input.totalSessions < before.completed)
        throw new ServiceError(
          `Le pack ne peut pas compter moins de séances que celles déjà effectuées (${before.completed}).`,
        );
      const packChanged =
        pack.totalSessions !== input.totalSessions ||
        pack.startDate !== input.startDate ||
        pack.expiresAt !== input.expiresAt;
      if (packChanged) {
        const updated = await tx.packs.update(pack.id, {
          totalSessions: input.totalSessions,
          startDate: input.startDate,
          expiresAt: input.expiresAt,
        });
        await tx.activity.create({
          type: "pack_updated",
          clientId,
          coachId: actor.id,
          message: `Pack de ${clientName(input)} mis à jour : ${before.completed}/${input.totalSessions} séances.`,
          createdAt: stamp(),
        });
        const after = input.totalSessions - before.completed;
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
export async function renewPack(
  actor: Coach,
  input: { clientId: string; totalSessions: number; startDate: string; expiresAt: string | null },
) {
  return repo.transaction(async (tx) => {
    const client = await tx.clients.get(input.clientId);
    if (!client) throw new ServiceError("Client introuvable.");
    const current = (await tx.packs.listByClient(client.id)).find((p) => p.status === "active");
    if (current) await tx.packs.update(current.id, { status: "archived" });
    await tx.packs.create({
      clientId: client.id,
      totalSessions: input.totalSessions,
      startDate: input.startDate || todayISO(),
      expiresAt: input.expiresAt,
      status: "active",
      recapClientSignedAt: null,
      recapCoachId: null,
      recapCoachSignedAt: null,
      createdAt: stamp(),
      updatedAt: stamp(),
    });
    if (client.status === "inactive") await tx.clients.update(client.id, { status: "active" });
    await tx.activity.create({
      type: "pack_created",
      clientId: client.id,
      coachId: actor.id,
      message: `Nouveau ${packLabel(input.totalSessions).toLowerCase()} pour ${clientName(client)}.`,
      createdAt: stamp(),
    });
  });
}
