import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { assertAdmin } from "../auth/access";
import { repo } from "../data";
import type { Coach } from "../types";
import { MIN_PASSWORD } from "./client-access";
import { ServiceError } from "./errors";

/**
 * Coach accounts, managed by admins. A new coach is never an admin: the two
 * admins (Coach Alioune, Docteur Aroua) are set in the database.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type CoachInput = { name: string; title: string; email: string; password: string };

export async function createCoach(actor: Coach, input: CoachInput) {
  assertAdmin(actor);
  const name = input.name.trim();
  const title = input.title.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 2 || name.length > 60) throw new ServiceError("Le nom doit faire entre 2 et 60 caractères.");
  if (title.length > 60) throw new ServiceError("Le titre est trop long (60 caractères maximum).");
  if (!EMAIL.test(email)) throw new ServiceError("Adresse e-mail invalide.");
  if (input.password.length < MIN_PASSWORD)
    throw new ServiceError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`);
  if (input.password.length > 72) throw new ServiceError("Le mot de passe est trop long (72 caractères maximum).");
  if (await repo.coaches.findByEmail(email)) throw new ServiceError("Un coach utilise déjà cette adresse e-mail.");
  if (await repo.clients.findByEmail(email))
    throw new ServiceError("Cette adresse e-mail est celle d’un client. Utilisez une autre adresse.");

  const { data, error } = await supabaseAdmin().auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    app_metadata: { role: "coach" },
    user_metadata: { name },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422)
      throw new ServiceError("Cette adresse e-mail a déjà un compte. Utilisez une autre adresse.");
    if (error?.code === "weak_password") throw new ServiceError("Mot de passe trop faible. Choisissez en un plus long.");
    throw new Error(`Supabase: ${error?.message}`);
  }

  const coach = await repo.coaches.create({
    userId: data.user.id,
    name,
    title,
    email,
    avatar: null,
    isAdmin: false,
    active: true,
  });
  await repo.activity.create({
    type: "coach_updated",
    clientId: null,
    coachId: actor.id,
    message: `${actor.name} a ajouté le coach ${coach.name}.`,
    createdAt: new Date().toISOString(),
  });
  return coach;
}

/** Turns a coach's access off (they can no longer sign in) or back on. Admins cannot be turned off. */
export async function setCoachActive(actor: Coach, coachId: string, active: boolean) {
  assertAdmin(actor);
  const coach = await repo.coaches.get(coachId);
  if (!coach) throw new ServiceError("Coach introuvable.");
  if (coach.isAdmin) throw new ServiceError("L’accès d’un administrateur ne peut pas être désactivé.");
  await repo.coaches.update(coach.id, { active });
  await repo.activity.create({
    type: "coach_updated",
    clientId: null,
    coachId: actor.id,
    message: `${actor.name} a ${active ? "réactivé" : "désactivé"} l’accès de ${coach.name}.`,
    createdAt: new Date().toISOString(),
  });
}
