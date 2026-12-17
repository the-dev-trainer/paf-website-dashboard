import { CHECKING_TYPE } from "../dossier/checking";
import { isISODate } from "../domain/dates";
import { MAX_PACK_SESSIONS } from "../domain/packs";

export type FieldErrors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+()\d\s.-]{6,20}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export type ClientInput = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  coachId: string;
  status: "active" | "inactive";
  notes: string;
  totalSessions: number;
  startDate: string;
  expiresAt: string | null;
};

export function parseClientForm(fd: FormData, coachIds: string[]): { data?: ClientInput; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const data: ClientInput = {
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    phone: str(fd, "phone"),
    email: str(fd, "email").toLowerCase(),
    coachId: str(fd, "coachId"),
    status: str(fd, "status") === "inactive" ? "inactive" : "active",
    notes: str(fd, "notes"),
    totalSessions: Number(str(fd, "totalSessions")),
    startDate: str(fd, "startDate"),
    expiresAt: str(fd, "expiresAt") || null,
  };

  if (data.firstName.length < 2) errors.firstName = "Prénom requis.";
  if (data.lastName.length < 2) errors.lastName = "Nom requis.";
  if (data.firstName.length > 60) errors.firstName = "60 caractères maximum.";
  if (data.lastName.length > 60) errors.lastName = "60 caractères maximum.";
  if (!PHONE.test(data.phone)) errors.phone = "Numéro de téléphone invalide.";
  if (!EMAIL.test(data.email)) errors.email = "Adresse e-mail invalide.";
  if (!coachIds.includes(data.coachId)) errors.coachId = "Choisissez un coach.";
  if (!Number.isInteger(data.totalSessions) || data.totalSessions < 1 || data.totalSessions > MAX_PACK_SESSIONS)
    errors.totalSessions = `Entre 1 et ${MAX_PACK_SESSIONS} séances.`;
  if (!isISODate(data.startDate)) errors.startDate = "Date de début requise.";
  if (data.expiresAt && !isISODate(data.expiresAt)) errors.expiresAt = "Date invalide.";
  if (data.expiresAt && isISODate(data.startDate) && data.expiresAt <= data.startDate)
    errors.expiresAt = "Doit être postérieure à la date de début.";
  if (data.notes.length > 2000) errors.notes = "2000 caractères maximum.";

  return Object.keys(errors).length ? { errors } : { data, errors };
}

export type ConsultationInput = {
  clientId: string | null;
  clientName: string;
  type: string;
  date: string;
  time: string;
  professionalId: string;
  status: "scheduled" | "completed" | "cancelled";
  notes: string;
};

export const CONSULTATION_TYPES = [
  "Consultation générale",
  "Consultation nutritionnelle",
  "Consultation diastasis",
  "Bilan de suivi",
  CHECKING_TYPE,
] as const;

export function parseConsultationForm(
  fd: FormData,
  coachIds: string[],
  clients: { id: string; name: string }[],
): { data?: ConsultationInput; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const clientId = str(fd, "clientId") || null;
  const linked = clientId ? clients.find((c) => c.id === clientId) : null;
  const status = str(fd, "status");
  const data: ConsultationInput = {
    clientId: linked?.id ?? null,
    clientName: linked?.name ?? str(fd, "clientName"),
    type: str(fd, "type"),
    date: str(fd, "date"),
    time: str(fd, "time"),
    professionalId: str(fd, "professionalId"),
    status: status === "completed" || status === "cancelled" ? status : "scheduled",
    notes: str(fd, "notes"),
  };

  if (clientId && !linked) errors.clientId = "Client introuvable.";
  if (!linked && data.clientName.length < 2) errors.clientName = "Choisissez un client ou saisissez un nom.";
  if (!(CONSULTATION_TYPES as readonly string[]).includes(data.type)) errors.type = "Type de consultation requis.";
  if (!isISODate(data.date)) errors.date = "Date requise.";
  if (!TIME.test(data.time)) errors.time = "Heure requise (HH:MM).";
  if (!coachIds.includes(data.professionalId)) errors.professionalId = "Choisissez un professionnel.";
  if (data.notes.length > 2000) errors.notes = "2000 caractères maximum.";

  return Object.keys(errors).length ? { errors } : { data, errors };
}
