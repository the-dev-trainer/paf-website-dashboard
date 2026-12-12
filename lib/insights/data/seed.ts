import "server-only";
import { randomUUID } from "node:crypto";
import { addDays, todayISO } from "../domain/dates";
import { crossedThreshold } from "../domain/packs";
import type {
  ActivityEntry,
  Client,
  ClientPack,
  Coach,
  Consultation,
  Notification,
  TrainingSession,
} from "../types";

export type InsightsDb = {
  version: 1;
  coaches: Coach[];
  clients: Client[];
  packs: ClientPack[];
  sessions: TrainingSession[];
  consultations: Consultation[];
  notifications: Notification[];
  activity: ActivityEntry[];
};

/** Fictional demonstration clients. */
const CLIENTS: {
  first: string;
  last: string;
  coach: "alioune" | "aroua";
  total: number;
  done: number;
  status?: "inactive";
  startedDaysAgo: number;
  notes?: string;
}[] = [
  { first: "Camille", last: "Laurent", coach: "alioune", total: 12, done: 10, startedDaysAgo: 46, notes: "Objectif : premier muscle-up avant l’été. Épaule droite à surveiller." },
  { first: "Yanis", last: "Benali", coach: "alioune", total: 12, done: 11, startedDaysAgo: 52, notes: "Très régulier. Prépare un concours de pompier." },
  { first: "Sarah", last: "Diallo", coach: "aroua", total: 12, done: 4, startedDaysAgo: 18, notes: "Reprise après une entorse de la cheville gauche." },
  { first: "Thomas", last: "Moreau", coach: "alioune", total: 12, done: 12, startedDaysAgo: 70, notes: "Pack terminé. Souhaite continuer sur la prise de muscle." },
  { first: "Inès", last: "Haddad", coach: "aroua", total: 12, done: 7, startedDaysAgo: 30 },
  { first: "Lucas", last: "Petit", coach: "alioune", total: 10, done: 3, startedDaysAgo: 14, notes: "Perte de poids, suivi nutritionnel en parallèle." },
  { first: "Aïcha", last: "Ndiaye", coach: "aroua", total: 12, done: 10, startedDaysAgo: 41, notes: "Travail de mobilité des hanches." },
  { first: "Hugo", last: "Fontaine", coach: "alioune", total: 8, done: 2, startedDaysAgo: 9 },
  { first: "Léa", last: "Rousseau", coach: "aroua", total: 12, done: 1, startedDaysAgo: 3, notes: "Premier pack. Débutante complète." },
  { first: "Mehdi", last: "Kaci", coach: "alioune", total: 12, done: 6, startedDaysAgo: 27 },
  { first: "Chloé", last: "Martin", coach: "aroua", total: 6, done: 5, startedDaysAgo: 20, notes: "Rééducation post-partum." },
  { first: "Antoine", last: "Girard", coach: "alioune", total: 12, done: 8, startedDaysAgo: 35 },
  { first: "Nora", last: "Belkacem", coach: "aroua", total: 12, done: 12, status: "inactive", startedDaysAgo: 120, notes: "En pause depuis son déménagement." },
  { first: "Julien", last: "Lefèvre", coach: "alioune", total: 4, done: 0, startedDaysAgo: 1, notes: "Bilan initial prévu cette semaine." },
];

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Timestamp on a given calendar day, at a given hour. */
const at = (day: string, hour: number, minute = 0) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, hour, minute).toISOString();
};

export function createSeed(): InsightsDb {
  const today = todayISO();
  const ownerEmail = process.env.INSIGHTS_ALLOWED_EMAIL?.trim().toLowerCase() || null;

  const coaches: Coach[] = [
    { id: "coach-alioune", name: "Coach Alioune", title: "Co-fondateur", email: ownerEmail, avatar: "/images/fondateurs/coach-alioune.jpg" },
    { id: "coach-aroua", name: "Coach Aroua", title: "Co-fondatrice", email: null, avatar: "/images/fondateurs/coach-aroua.jpg" },
  ];
  const coachId = (k: "alioune" | "aroua") => `coach-${k}`;

  const clients: Client[] = [];
  const packs: ClientPack[] = [];
  const sessions: TrainingSession[] = [];
  const notifications: Notification[] = [];
  const activity: ActivityEntry[] = [];

  CLIENTS.forEach((c, index) => {
    const start = addDays(today, -c.startedDaysAgo);
    const clientId = randomUUID();
    const packId = randomUUID();
    const created = at(start, 9, 30);

    clients.push({
      id: clientId,
      firstName: c.first,
      lastName: c.last,
      phone: `06 ${String(12 + index * 7).padStart(2, "0")} ${String(34 + index * 3).padStart(2, "0")} ${String(56 - index).padStart(2, "0")} ${String(78 - index * 2).padStart(2, "0")}`,
      email: `${slug(c.first)}.${slug(c.last)}@exemple.fr`,
      coachId: coachId(c.coach),
      status: c.status ?? "active",
      notes: c.notes ?? "",
      createdAt: created,
      updatedAt: created,
    });
    packs.push({
      id: packId,
      clientId,
      totalSessions: c.total,
      startDate: start,
      expiresAt: c.total >= 10 ? addDays(start, 120) : null,
      status: "active",
      createdAt: created,
      updatedAt: created,
    });
    activity.push({
      id: randomUUID(),
      type: "client_created",
      clientId,
      coachId: coachId(c.coach),
      message: `Nouveau client : ${c.first} ${c.last}, pack de ${c.total} séances.`,
      createdAt: created,
    });

    // Spread completed sessions evenly from the start date until today.
    const span = Math.max(1, c.startedDaysAgo);
    for (let n = 1; n <= c.done; n++) {
      const daysAgo = Math.round(span - (span * n) / (c.done + 0.4));
      const day = addDays(today, -Math.max(0, daysAgo));
      const recordedAt = at(day, 8 + ((index + n) % 10), (n * 13) % 60);
      sessions.push({
        id: randomUUID(),
        clientId,
        packId,
        coachId: coachId(c.coach),
        performedOn: day,
        recordedAt,
        status: "completed",
        voidedAt: null,
        voidReason: null,
        requestId: randomUUID(),
      });
      const before = c.total - (n - 1);
      const after = c.total - n;
      activity.push({
        id: randomUUID(),
        type: "session_recorded",
        clientId,
        coachId: coachId(c.coach),
        message: `Séance ${n}/${c.total} effectuée par ${c.first} ${c.last}.`,
        createdAt: recordedAt,
      });
      const kind = crossedThreshold(before, after);
      if (kind) {
        notifications.push({
          id: randomUUID(),
          kind,
          clientId,
          packId,
          remaining: after,
          total: c.total,
          dedupeKey: `${packId}:${after}`,
          createdAt: recordedAt,
          // Older alerts are already read; the latest ones are not.
          readAt: daysAgo > 6 ? addDays(day, 1) + "T09:00:00.000Z" : null,
        });
      }
    }
  });

  const byName = (first: string) => clients.find((c) => c.firstName === first)!;
  const consult = (
    first: string | null,
    name: string,
    type: string,
    dayOffset: number,
    time: string,
    pro: "alioune" | "aroua",
    status: Consultation["status"],
    notes = "",
  ): Consultation => {
    const client = first ? byName(first) : null;
    const created = at(addDays(today, Math.min(dayOffset, 0) - 3), 11);
    return {
      id: randomUUID(),
      clientId: client?.id ?? null,
      clientName: client ? `${client.firstName} ${client.lastName}` : name,
      type,
      date: addDays(today, dayOffset),
      time,
      professionalId: coachId(pro),
      status,
      notes,
      createdAt: created,
      updatedAt: created,
    };
  };

  const consultations: Consultation[] = [
    consult("Julien", "", "Consultation générale", 1, "10:00", "alioune", "scheduled", "Bilan initial, objectifs et antécédents."),
    consult("Lucas", "", "Consultation nutritionnelle", 2, "18:30", "aroua", "scheduled"),
    consult(null, "Fatou Sow", "Consultation générale", 3, "12:15", "aroua", "scheduled", "Nouvelle demande via le site."),
    consult("Thomas", "", "Bilan de suivi", 5, "17:00", "alioune", "scheduled", "Point de fin de pack et renouvellement."),
    consult("Sarah", "", "Consultation nutritionnelle", 8, "09:30", "aroua", "scheduled"),
    consult("Camille", "", "Bilan de suivi", -2, "19:00", "alioune", "completed", "Bonne progression sur les tractions."),
    consult("Inès", "", "Consultation nutritionnelle", -5, "11:00", "aroua", "completed"),
    consult(null, "Karim Mansour", "Consultation générale", -1, "16:00", "alioune", "cancelled", "Annulée par le client, à recontacter."),
  ];
  for (const c of consultations) {
    activity.push({
      id: randomUUID(),
      type: "consultation_created",
      clientId: c.clientId,
      coachId: c.professionalId,
      message: `Consultation planifiée : ${c.type.toLowerCase()} avec ${c.clientName}.`,
      createdAt: c.createdAt,
    });
  }

  return { version: 1, coaches, clients, packs, sessions, consultations, notifications, activity };
}
