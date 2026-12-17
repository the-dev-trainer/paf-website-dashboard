import "server-only";
import { sendMail } from "@/lib/mail";
import { repo } from "../data";
import { addMonths, formatDate, formatDayMonth } from "../domain/dates";
import { CHECKING_EVERY_MONTHS } from "../dossier/checking";
import { indicators, str, type ComputeContext, type Indicators } from "../dossier/compute";
import { renderReportPdf } from "../dossier/pdf";
import { buildReport, type History, type Report } from "../dossier/report";
import { answerKeys, isComplete, kindForType, KIND_LABEL, MONTHS, type Answers, type DossierKind } from "../dossier/schema";
import type { Client, Coach, Consultation, ConsultationDossier, TrainingSession } from "../types";
import { ServiceError } from "./errors";

const stamp = () => new Date().toISOString();
const EMAIL = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}/i;

/* ------------------------------------------------------------------ */
/* Context: the client's other dossiers                                */
/* ------------------------------------------------------------------ */

type Dated = { dossier: ConsultationDossier; date: string; time: string };

/** The client's dossiers with the date of their consultation, oldest first. */
async function clientDossiers(clientId: string | null): Promise<Dated[]> {
  if (!clientId) return [];
  const [dossiers, consultations] = await Promise.all([repo.dossiers.list({ clientId }), repo.consultations.list()]);
  const byId = new Map(consultations.map((c) => [c.id, c]));
  return dossiers
    .flatMap((d) => {
      const c = byId.get(d.consultationId);
      return c && c.status !== "cancelled" ? [{ dossier: d, date: c.date, time: c.time }] : [];
    })
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

const before = (x: Dated, c: Consultation) => (x.date + x.time).localeCompare(c.date + c.time) < 0 && x.dossier.consultationId !== c.id;

/** The client's dossier médical (M0) for a consultation: the latest one up to that date. */
function baseDossier(all: Dated[], c: Consultation): Dated | null {
  const m0 = all.filter((x) => x.dossier.kind === "dossier" && (before(x, c) || x.dossier.consultationId === c.id));
  return m0.at(-1) ?? null;
}

const contextFor = (kind: DossierKind, date: string, base: Dated | null): ComputeContext => ({
  kind,
  date,
  base: base
    ? {
        naissance: str(base.dossier.answers, "a1.naissance") || undefined,
        sexe: str(base.dossier.answers, "a1.sexe") || undefined,
        taille: Number(str(base.dossier.answers, "c2.taille").replace(",", ".")) || undefined,
      }
    : undefined,
});

/** What a monthly point is compared with: M0, the previous point, and the weight curve. */
function historyFor(all: Dated[], c: Consultation, current: Answers): { ctx: ComputeContext; history: History; baseAnswers?: Answers } {
  const base = baseDossier(all, c);
  const ctx = contextFor("suivi", c.date, base);
  const depart = base ? indicators(base.dossier.answers, contextFor("dossier", base.date, base)) : null;
  const earlier = all.filter((x) => x.dossier.kind === "suivi" && before(x, c) && (!base || x.date >= base.date));
  const last = earlier.at(-1);
  const previous: Indicators | null = last ? indicators(last.dossier.answers, { ...ctx, date: last.date }) : depart;
  const points: History["points"] = [];
  if (base) points.push({ label: "M0", value: depart?.poids ?? null });
  earlier.forEach((x, i) =>
    points.push({ label: str(x.dossier.answers, "s1.mois") || `M${i + 1}`, value: indicators(x.dossier.answers, { ...ctx, date: x.date }).poids }),
  );
  points.push({ label: str(current, "s1.mois") || `M${earlier.length + 1}`, value: indicators(current, ctx).poids });
  return { ctx: { ...ctx, previous }, history: { depart, previous, points }, baseAnswers: base?.dossier.answers };
}

/**
 * What a checking is compared with: the start (M0, or the first point when
 * there is no dossier médical) and the latest point of any form before it.
 */
function checkingHistoryFor(all: Dated[], c: Consultation, current: Answers): { ctx: ComputeContext; history: History; baseAnswers?: Answers } {
  const base = baseDossier(all, c);
  const ctx = contextFor("checking", c.date, base);
  const points = all
    .filter((x) => (x === base || x.dossier.kind !== "dossier") && before(x, c))
    .map((x) => ({ date: x.date, values: indicators(x.dossier.answers, { ...ctx, kind: x.dossier.kind, date: x.date }) }));
  const depart = points[0]?.values ?? null;
  const previous = points.at(-1)?.values ?? null;
  const curve = [...points.map((p) => ({ label: formatDayMonth(p.date), value: p.values.poids })), { label: formatDayMonth(c.date), value: indicators(current, ctx).poids }];
  // The start and the latest points: more would not be readable.
  const shown = curve.length > 8 ? [curve[0], ...curve.slice(-7)] : curve;
  return { ctx: { ...ctx, previous }, history: { depart, previous, points: shown }, baseAnswers: base?.dossier.answers };
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

export type DossierView = {
  consultation: Consultation;
  client: Client | null;
  dossier: ConsultationDossier | null;
  kind: DossierKind;
  ctx: ComputeContext;
  history: History | null;
  /** For a monthly point or a checking: the client's dossier médical (civility, name). */
  baseAnswers?: Answers;
  professionalName: string;
};

export async function getDossierView(consultationId: string): Promise<DossierView | null> {
  const consultation = await repo.consultations.get(consultationId);
  if (!consultation) return null;
  const [client, dossier, pro, all] = await Promise.all([
    consultation.clientId ? repo.clients.get(consultation.clientId) : Promise.resolve(null),
    repo.dossiers.findByConsultation(consultation.id),
    repo.coaches.get(consultation.professionalId),
    clientDossiers(consultation.clientId),
  ]);
  const kind = dossier?.kind ?? kindForType(consultation.type);
  const base = { consultation, client, dossier, kind, professionalName: pro?.name ?? "PAF" };
  if (kind !== "dossier") {
    const { ctx, history, baseAnswers } = (kind === "checking" ? checkingHistoryFor : historyFor)(all, consultation, dossier?.answers ?? {});
    return { ...base, ctx, history, baseAnswers };
  }
  return { ...base, ctx: contextFor("dossier", consultation.date, null), history: null };
}

export async function reportFor(view: DossierView): Promise<Report> {
  const author = view.dossier?.completedBy ? (await repo.coaches.get(view.dossier.completedBy))?.name : null;
  return buildReport({
    kind: view.kind,
    answers: view.dossier?.answers ?? {},
    ctx: view.ctx,
    clientName: view.client ? `${view.client.firstName} ${view.client.lastName}` : view.consultation.clientName,
    consultationType: view.consultation.type,
    author: author ?? view.professionalName,
    history: view.history ?? undefined,
    baseAnswers: view.baseAnswers,
  });
}

/** The address the compte rendu goes to by default: the client file, or the online booking. */
export function defaultRecipient(view: DossierView): string {
  return view.client?.email || view.consultation.notes.match(EMAIL)?.[0] || str(view.dossier?.answers ?? {}, "a1.email");
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

function prefill(kind: DossierKind, c: Consultation, client: Client | null, all: Dated[], sessions: TrainingSession[]): Answers {
  const a: Answers = {};
  if (kind === "dossier") {
    // Identity known from an earlier dossier of the same client.
    const earlier = [...all].reverse().find((x) => x.dossier.kind === "dossier" && x.dossier.consultationId !== c.id);
    if (earlier)
      for (const [k, v] of Object.entries(earlier.dossier.answers))
        if (k.startsWith("a1.") || k.startsWith("b3.") || k === "c2.taille") a[k] = v;
    const [first, ...rest] = c.clientName.trim().split(/\s+/);
    a["a1.prenom"] = client?.firstName ?? first ?? "";
    a["a1.nom"] = client?.lastName ?? rest.join(" ");
    if (client?.phone) a["a1.telephone"] = client.phone;
    const email = client?.email || c.notes.match(EMAIL)?.[0];
    if (email) a["a1.email"] = email;
    a["a1.date_consult"] = c.date;
    a["a1.lieu"] = "PAF";
    a["a2.medecin"] = "Dr. Aroua";
    a["a2.coach"] = "Coach Alioune";
    a["a4.date"] = c.date;
    return a;
  }
  if (kind === "checking") {
    const done = all.filter((x) => x.dossier.kind === "checking" && before(x, c));
    const last = done.at(-1)?.dossier.answers ?? {};
    const m0 = baseDossier(all, c)?.dossier.answers ?? {};
    const known: [string, string][] = [
      ["k1.naissance", str(last, "k1.naissance") || str(m0, "a1.naissance")],
      ["k1.sexe", str(last, "k1.sexe") || str(m0, "a1.sexe")],
      ["k3.taille", str(last, "k3.taille") || str(m0, "c2.taille")],
      ["k1.objectifs", str(last, "k7.objectifs")],
      ["k2.traitements", str(last, "k2.traitements")],
    ];
    for (const [k, v] of known) if (v) a[k] = v;
    a["k1.numero"] = String(done.length + 1);
    a["k1.date"] = c.date;
    a["k1.prochain"] = addMonths(c.date, CHECKING_EVERY_MONTHS);
    // Sessions since the last checking, 3 months back at most for a first one.
    const since = done.at(-1)?.date ?? addMonths(c.date, -CHECKING_EVERY_MONTHS);
    a["k5.realisees"] = String(sessions.filter((s) => s.status === "completed" && s.performedOn > since && s.performedOn <= c.date).length);
    return a;
  }
  const earlier = all.filter((x) => x.dossier.kind === "suivi" && before(x, c));
  a["s1.date"] = c.date;
  a["s1.mois"] = MONTHS[Math.min(earlier.length, MONTHS.length - 1)];
  const last = earlier.at(-1);
  if (last) for (const [k, v] of Object.entries(last.dossier.answers)) if (k.startsWith("s8.")) a[k] = v;
  const base = baseDossier(all, c);
  if (!a["s8.poids"] && base && str(base.dossier.answers, "b1.poids_souhaite")) a["s8.poids"] = str(base.dossier.answers, "b1.poids_souhaite");
  return a;
}

/** The dossier of a consultation, created (pre-filled) the first time it is opened. */
export async function openDossier(actor: Coach, consultationId: string): Promise<ConsultationDossier> {
  const c = await repo.consultations.get(consultationId);
  if (!c) throw new ServiceError("Consultation introuvable.");
  if (c.status === "cancelled") throw new ServiceError("Cette consultation est annulée.");
  const existing = await repo.dossiers.findByConsultation(c.id);
  if (existing) return existing;
  const kind = kindForType(c.type);
  const [client, all, sessions] = await Promise.all([
    c.clientId ? repo.clients.get(c.clientId) : null,
    clientDossiers(c.clientId),
    kind === "checking" && c.clientId ? repo.sessions.list({ clientId: c.clientId }) : [],
  ]);
  try {
    return await repo.dossiers.create({
      consultationId: c.id,
      clientId: c.clientId,
      kind,
      answers: prefill(kind, c, client, all, sessions),
      status: "draft",
      completedAt: null,
      completedBy: null,
      sentAt: null,
      sentBy: null,
      sentTo: null,
      createdBy: actor.id,
      createdAt: stamp(),
      updatedAt: stamp(),
    });
  } catch (e) {
    // Opened twice at the same time: the other request created it.
    const again = await repo.dossiers.findByConsultation(c.id);
    if (again) return again;
    throw e;
  }
}

/** Keeps only the keys the form knows, with the right shape and a sane size. */
export function sanitizeAnswers(kind: DossierKind, input: unknown): Answers {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new ServiceError("Réponses invalides.");
  const allowed = answerKeys(kind);
  const out: Answers = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const shape = allowed.get(k);
    if (!shape) continue;
    if (shape === "list") {
      if (!Array.isArray(v)) continue;
      const items = [...new Set(v.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 300)))].filter(Boolean).slice(0, 40);
      if (items.length) out[k] = items;
    } else if (typeof v === "string") {
      const text = v.slice(0, 5000);
      if (text.trim()) out[k] = text;
    }
  }
  return out;
}

async function draft(id: string) {
  const d = await repo.dossiers.get(id);
  if (!d) throw new ServiceError("Dossier introuvable.");
  return d;
}

export async function saveDossierAnswers(id: string, answers: unknown) {
  const d = await draft(id);
  if (d.status === "completed") throw new ServiceError("Ce dossier est finalisé : rouvrez-le pour le modifier.");
  const clean = sanitizeAnswers(d.kind, answers);
  const updated = await repo.dossiers.update(id, { answers: clean, updatedAt: stamp() });
  return updated.updatedAt;
}

export async function finalizeDossier(actor: Coach, id: string, answers: unknown) {
  const d = await draft(id);
  const clean = sanitizeAnswers(d.kind, answers);
  if (!isComplete(d.kind, clean))
    throw new ServiceError("Chaque section doit être marquée « complétée » ou « non réalisée » avant de générer le compte rendu.");
  const c = await repo.consultations.get(d.consultationId);
  if (!c) throw new ServiceError("Consultation introuvable.");
  await repo.dossiers.update(id, { answers: clean, status: "completed", completedAt: stamp(), completedBy: actor.id, updatedAt: stamp() });
  if (c.status === "scheduled") await repo.consultations.update(c.id, { status: "completed" });
  await repo.activity.create({
    type: "consultation_updated",
    clientId: c.clientId,
    coachId: actor.id,
    message: `Compte rendu de consultation (${KIND_LABEL[d.kind].toLowerCase()}) de ${c.clientName} finalisé.`,
    createdAt: stamp(),
  });
}

export async function reopenDossier(id: string) {
  const d = await draft(id);
  if (d.status !== "completed") return;
  await repo.dossiers.update(id, { status: "draft", updatedAt: stamp() });
}

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function pdfFilename(report: Report, view: DossierView) {
  const what = { dossier: "compte-rendu", suivi: "mon-suivi-paf", checking: "checking-paf" }[report.kind];
  return `${what}-${slug(report.patient) || "client"}-${view.consultation.date}.pdf`;
}

export async function reportPdf(view: DossierView) {
  const report = await reportFor(view);
  return { report, pdf: await renderReportPdf(report), filename: pdfFilename(report, view) };
}

/** E-mails the compte rendu as a PDF attachment, from the PAF Gmail account. */
export async function sendReport(actor: Coach, consultationId: string, to: string) {
  const address = to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new ServiceError("Adresse e-mail invalide.");
  const view = await getDossierView(consultationId);
  if (!view?.dossier) throw new ServiceError("Dossier introuvable.");
  if (view.dossier.status !== "completed") throw new ServiceError("Finalisez le dossier avant d’envoyer le compte rendu.");
  const { report, pdf, filename } = await reportPdf(view);
  const first = view.client?.firstName ?? report.patient.split(" ")[0];
  const what = report.kind === "checking" ? "votre checking trimestriel" : report.kind === "suivi" ? `votre point de suivi${report.title.includes("·") ? ` (${report.title.split("· ")[1]})` : ""}` : "votre consultation";
  try {
    await sendMail({
      to: address,
      // Reports always go out under the doctor's name, whoever clicks "Envoyer".
      fromName: "Docteur Aroua · Peak Athletic Force",
      subject: report.kind !== "dossier" ? `${report.title} · Peak Athletic Force` : `Compte rendu de votre consultation du ${formatDate(view.consultation.date)}`,
      text: [
        `Bonjour ${first},`,
        `Vous trouverez en pièce jointe le compte rendu de ${what} du ${formatDate(view.consultation.date)} chez Peak Athletic Force.`,
        "Ce document contient des informations médicales personnelles : conservez-le et ne le transférez qu’aux professionnels de santé qui vous suivent.",
        "Pour toute question, répondez simplement à cet e-mail ou appelez-nous au 78 119 96 13 · 77 820 84 21.",
        `À très bientôt,\nDocteur Aroua · Peak Athletic Force\nFann Hock, rue 53`,
      ].join("\n\n"),
      attachments: [{ filename, content: pdf, contentType: "application/pdf" }],
    });
  } catch (e) {
    console.error("[dossier mail]", e);
    throw new ServiceError("L’e-mail n’a pas pu être envoyé. Vérifiez la configuration Gmail (GMAIL_USER, GMAIL_APP_PASSWORD) et réessayez.");
  }
  await repo.dossiers.update(view.dossier.id, { sentAt: stamp(), sentBy: actor.id, sentTo: address });
  await repo.activity.create({
    type: "consultation_updated",
    clientId: view.consultation.clientId,
    coachId: actor.id,
    message: `Compte rendu de ${view.consultation.clientName} envoyé par e-mail à ${address}.`,
    createdAt: stamp(),
  });
  return address;
}

/** Dossier status per consultation, for the consultations list. */
export async function dossierSummaries(): Promise<Map<string, Pick<ConsultationDossier, "id" | "kind" | "status" | "sentAt" | "sentTo">>> {
  try {
    const all = await repo.dossiers.list();
    return new Map(all.map((d) => [d.consultationId, { id: d.id, kind: d.kind, status: d.status, sentAt: d.sentAt, sentTo: d.sentTo }]));
  } catch (e) {
    // The table comes from a later migration: the list still works without it.
    console.error("[dossiers]", e);
    return new Map();
  }
}
