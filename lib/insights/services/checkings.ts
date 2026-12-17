import "server-only";
import { repo } from "../data";
import { addMonths, todayISO } from "../domain/dates";
import { CHECKING_EVERY_MONTHS, CHECKING_TYPE } from "../dossier/checking";
import type { Client, Coach, Consultation, ConsultationDossier } from "../types";
import { saveConsultation } from "./consultations";
import { openDossier } from "./dossiers";
import { clientName } from "./notifications";
import { ServiceError } from "./errors";

/**
 * The checking every client goes through every 3 months: a consultation of its
 * own type, with its own form and compte rendu (lib/insights/dossier/checking.ts).
 */

type Checking = { consultation: Consultation; dossier: ConsultationDossier | null };

/** The client's checkings that were not cancelled, newest first. */
async function clientCheckings(clientId: string): Promise<Checking[]> {
  const [consultations, dossiers] = await Promise.all([repo.consultations.list(), repo.dossiers.list({ clientId })]);
  return consultations
    .filter((c) => c.clientId === clientId && c.type === CHECKING_TYPE && c.status !== "cancelled")
    .map((c) => ({ consultation: c, dossier: dossiers.find((d) => d.consultationId === c.id) ?? null }))
    .sort((a, b) => `${b.consultation.date}${b.consultation.time}`.localeCompare(`${a.consultation.date}${a.consultation.time}`));
}

/** The checking "Faire le checking" continues instead of creating another one. */
const openOne = (all: Checking[], today: string) =>
  all.find((x) => x.dossier?.status === "draft") ??
  all.find((x) => !x.dossier && x.consultation.status === "scheduled" && x.consultation.date === today) ??
  null;

export type CheckingOverview = {
  done: { consultationId: string; date: string; sentAt: string | null }[];
  inProgress: boolean;
  /** 3 months after the last checking, or after the client's first day. */
  nextOn: string;
  due: boolean;
};

export async function checkingOverview(clientId: string, memberSince: string): Promise<CheckingOverview> {
  const all = await clientCheckings(clientId);
  const today = todayISO();
  const done = all
    .filter((x) => x.dossier?.status === "completed")
    .map((x) => ({ consultationId: x.consultation.id, date: x.consultation.date, sentAt: x.dossier!.sentAt }));
  const nextOn = addMonths(done[0]?.date ?? memberSince, CHECKING_EVERY_MONTHS);
  return { done, inProgress: !!openOne(all, today)?.dossier, nextOn, due: nextOn <= today };
}

/** Opens the client's current checking, or starts one now. Returns the consultation id. */
export async function startChecking(actor: Coach, client: Client): Promise<string> {
  if (client.status !== "active") throw new ServiceError("Ce client est inactif : réactivez sa fiche avant de faire un checking.");
  const today = todayISO();
  const current = openOne(await clientCheckings(client.id), today);
  let id = current?.consultation.id;
  if (!id) {
    // Two scheduled consultations cannot share a time slot: take the first free minute from now.
    const taken = new Set((await repo.consultations.list()).filter((c) => c.date === today && c.status === "scheduled").map((c) => c.time.slice(0, 5)));
    const now = new Date();
    let minute = now.getHours() * 60 + now.getMinutes();
    const label = () => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
    while (taken.has(label()) && minute < 23 * 60 + 59) minute++;
    id = await saveConsultation(actor, null, {
      clientId: client.id,
      clientName: clientName(client),
      type: CHECKING_TYPE,
      date: today,
      time: label(),
      professionalId: actor.id,
      status: "scheduled",
      notes: "",
    });
  }
  await openDossier(actor, id);
  return id;
}
