import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { repo } from "../data";
import type { Client, Coach } from "../types";
import { ServiceError } from "./errors";
import { clientName } from "./notifications";

/**
 * Client space accounts. A coach registers the client's e-mail and a
 * password; the account is a Supabase Auth user (role "client") linked to
 * the client record. The client can sign in only while access is active.
 */

export const MIN_PASSWORD = 8;

function checkPassword(password: string) {
  if (password.length < MIN_PASSWORD)
    throw new ServiceError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`);
  if (password.length > 72) throw new ServiceError("Le mot de passe est trop long (72 caractères maximum).");
}

async function getClient(clientId: string): Promise<Client> {
  const client = await repo.clients.get(clientId);
  if (!client) throw new ServiceError("Client introuvable.");
  return client;
}

const log = (actor: Coach, client: Client, message: string) =>
  repo.activity.create({
    type: "client_access_updated",
    clientId: client.id,
    coachId: actor.id,
    message,
    createdAt: new Date().toISOString(),
  });

/** Creates the client's account with the client's e-mail and the given password. */
export async function createClientAccount(actor: Coach, input: { clientId: string; password: string; activate: boolean }) {
  checkPassword(input.password);
  const client = await getClient(input.clientId);
  if (client.userId) throw new ServiceError("Ce client a déjà un compte. Modifiez plutôt son mot de passe.");
  if (input.activate && client.status !== "active")
    throw new ServiceError("Le client est inactif : réactivez sa fiche avant d’activer son accès.");

  const { data, error } = await supabaseAdmin().auth.admin.createUser({
    email: client.email,
    password: input.password,
    email_confirm: true,
    app_metadata: { role: "client" },
    user_metadata: { first_name: client.firstName, last_name: client.lastName },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422)
      throw new ServiceError("Cette adresse e-mail a déjà un compte (peut être un compte coach). Utilisez une autre adresse.");
    if (error?.code === "weak_password") throw new ServiceError("Mot de passe trop faible. Choisissez en un plus long.");
    throw new Error(`Supabase: ${error?.message}`);
  }
  await repo.clients.update(client.id, { userId: data.user.id, portalActive: input.activate });
  await log(
    actor,
    client,
    `Compte espace client créé pour ${clientName(client)}${input.activate ? " et activé" : ", en attente d’activation"}.`,
  );
}

export async function setPortalActive(actor: Coach, clientId: string, active: boolean) {
  const client = await getClient(clientId);
  if (!client.userId) throw new ServiceError("Créez d’abord le compte du client.");
  if (active && client.status !== "active")
    throw new ServiceError("Le client est inactif : réactivez sa fiche avant d’activer son accès.");
  // Takes effect on the client's next page or action: requireClient checks it every time.
  await repo.clients.update(client.id, { portalActive: active });
  await log(actor, client, `Accès à l’espace client ${active ? "activé" : "désactivé"} pour ${clientName(client)}.`);
}

export async function setClientPassword(actor: Coach, clientId: string, password: string) {
  checkPassword(password);
  const client = await getClient(clientId);
  if (!client.userId) throw new ServiceError("Ce client n’a pas encore de compte.");
  const { error } = await supabaseAdmin().auth.admin.updateUserById(client.userId, { password });
  if (error) {
    if (error.code === "weak_password") throw new ServiceError("Mot de passe trop faible. Choisissez en un plus long.");
    throw new Error(`Supabase: ${error.message}`);
  }
  await log(actor, client, `Mot de passe de l’espace client modifié pour ${clientName(client)}.`);
}

/** Keeps the login e-mail in step when a coach changes the client's e-mail. */
export async function syncClientLoginEmail(client: Client, email: string) {
  if (!client.userId || client.email.toLowerCase() === email.toLowerCase()) return;
  const { error } = await supabaseAdmin().auth.admin.updateUserById(client.userId, { email, email_confirm: true });
  if (error) {
    if (error.code === "email_exists" || error.status === 422)
      throw new ServiceError("Cette adresse e-mail est déjà utilisée par un autre compte.");
    throw new Error(`Supabase: ${error.message}`);
  }
}
