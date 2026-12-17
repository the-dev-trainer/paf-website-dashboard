/**
 * The compte rendu: the answers written up as a personal letter to the client,
 * on the model of public/images/consultations/example compte rendu .docx
 * (cover, "Bonjour Madame…", banded sections, ✓/⚠ result lines, yellow alert
 * boxes, pink advice boxes, points clés, prochaine étape, signature).
 * Empty answers are left out. The same structure is rendered on screen
 * (CompteRendu.tsx) and as a PDF (pdf.tsx).
 */
import { formatDate } from "../domain/dates";
import {
  ageAt,
  compute,
  fmt,
  INDICATOR_LABELS,
  indicators,
  list,
  num,
  plafond,
  scoreQuestionnaire,
  str,
  type ComputeContext,
  type Indicators,
  type Tone,
} from "./compute";
import {
  BIO_GROUPS,
  BIO_ROWS,
  IMAGING_ROWS,
  PLAINTES_ROWS,
  cellKey,
  sectionState,
  type Answers,
  type DossierKind,
} from "./schema";

/* ------------------------------------------------------------------ */
/* Document model                                                      */
/* ------------------------------------------------------------------ */

export type DataLine = { label: string; value: string; note?: string; tone?: Tone };
export type Block =
  /** Sub-heading with a purple bar. */
  | { t: "h"; text: string }
  /** Bold lead-in, e.g. "Interprétation médicale :". */
  | { t: "label"; text: string }
  | { t: "p"; text: string }
  /** "Label : value — note" lines (grey, bold). */
  | { t: "data"; items: DataLine[] }
  /** ✓ (ok) or ⚠ (warn) result lines. */
  | { t: "checks"; items: { ok: boolean; text: string }[] }
  /** "–" bullet list. */
  | { t: "list"; items: string[] }
  /** warn: yellow ⚠ box · key: pink advice box · info: lavender box · alert: red box. */
  | { t: "box"; tone: "warn" | "key" | "info" | "alert"; text: string; title?: string }
  | { t: "table"; head: string[]; rows: string[][]; widths?: number[] }
  | { t: "chart"; title: string; unit: string; points: { label: string; value: number | null }[]; target: number | null; /** Points named by date: no "M1, M2…" slots ahead. */ dated?: boolean };

export type ReportSection = { title: string; blocks: Block[] };

export type Report = {
  kind: DossierKind;
  /** Browser / PDF title. */
  title: string;
  cover: { eyebrow: string; title: string; subtitle: string; name: string; stats: string; team: string } | null;
  /** Running header of the content pages. */
  runningHead: string;
  patient: string;
  date: string;
  greeting: string[];
  sections: ReportSection[];
  closing: string[];
  signatures: string[];
  author: string;
};

export type History = {
  /** M0: the client's dossier médical. */
  depart: Indicators | null;
  /** The point just before this one (or M0). */
  previous: Indicators | null;
  /** Weight at M0, M1… up to this point. */
  points: { label: string; value: number | null }[];
};

export type ReportInput = {
  kind: DossierKind;
  answers: Answers;
  ctx: ComputeContext;
  clientName: string;
  consultationType: string;
  author: string;
  history?: History;
  /** For a monthly point or a checking: the civility and name from the dossier médical. */
  baseAnswers?: Answers;
};

export const TEAM = "Dr. Aroua · Coach Alioune";

/* ------------------------------------------------------------------ */
/* Writing helpers                                                     */
/* ------------------------------------------------------------------ */

export const joinFr = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;

const lower = (s: string) => (s && !/^[A-Z]{2}/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const sentence = (s: string) => (s ? cap(s) + (/[.!?…»:]$/.test(s) ? "" : ".") : "");

/** One item per non-empty line (a leading "-", "–" or "•" is dropped). */
const lines = (s: string) =>
  s
    .split(/\n+/)
    .map((l) => l.replace(/^\s*[-–•·]\s*/, "").trim())
    .filter(Boolean);
/** One item per paragraph (blank line), or per line if there is no blank line. */
const paragraphs = (s: string) => (/\n\s*\n/.test(s) ? s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) : lines(s));

/** Selected options plus the "Autre" text. */
function choices(a: Answers, key: string): string[] {
  const out = list(a, key).filter(Boolean);
  const other = str(a, `${key}.autre`);
  if (other) out.push(other);
  const single = str(a, key);
  if (!out.length && single) out.push(single);
  return out;
}

const withUnit = (v: string, unit?: string) => (v && unit && /^\s*-?[\d.,]+\s*$/.test(v) ? `${v.trim()} ${unit}` : v);
const cell = (a: Answers, field: string, row: string, col: string) => str(a, cellKey(field, row, col));

function data(a: Answers, items: [string, string, string?][]): DataLine[] {
  return items.map(([label, key, unit]) => ({ label, value: withUnit(str(a, key), unit) })).filter((d) => d.value);
}

type Maybe = Block | null | false | undefined | "";
function blocks(...add: (Maybe | Maybe[])[]): Block[] {
  const out: Block[] = [];
  for (const item of add.flat()) {
    if (!item) continue;
    if ((item.t === "data" || item.t === "checks" || item.t === "list") && !item.items.length) continue;
    if (item.t === "table" && !item.rows.length) continue;
    if ((item.t === "p" || item.t === "box") && !item.text.trim()) continue;
    out.push(item);
  }
  return out;
}
/** A sub-heading, only if what follows has content. */
function group(title: string, ...add: (Maybe | Maybe[])[]): Block[] {
  const content = blocks(...add);
  return content.length ? [{ t: "h", text: title }, ...content] : [];
}
const warnBoxes = (text: string): Block[] => paragraphs(text).map((p) => ({ t: "box", tone: "warn", text: p }));
const keyBoxes = (text: string): Block[] => paragraphs(text).map((p) => ({ t: "box", tone: "key", text: p }));

/** The doctor's commentary on a result (C9 grid): text, ⚠ box, pink box. */
function commentary(a: Answers, row: string, fallback?: string): Block[] {
  const c = (col: string) => cell(a, "c9.commentaires", row, col);
  return blocks(
    paragraphs(c("commentaire") || fallback || "").map((p): Block => ({ t: "p", text: p })),
    warnBoxes(c("alerte")),
    keyBoxes(c("objectif")),
  );
}

const height = (cm: number) => (cm >= 100 ? `${Math.floor(cm / 100)}m${String(Math.round(cm % 100)).padStart(2, "0")}` : `${fmt(cm)} cm`);

function fcNote(fc: number): { note: string; tone: Tone } {
  if (fc < 50) return { note: "Basse", tone: "warn" };
  if (fc <= 80) return { note: "Normale", tone: "ok" };
  if (fc <= 100) return { note: "Légèrement élevée", tone: "warn" };
  return { note: "Élevée", tone: "urgent" };
}

/** "Madame", "Mademoiselle", "Monsieur" from the civility or the sex. */
function civility(a: Answers): string {
  return str(a, "a1.civilite") || (str(a, "a1.sexe") === "Homme" ? "Monsieur" : str(a, "a1.sexe") === "Femme" ? "Madame" : "");
}

/* ------------------------------------------------------------------ */
/* Dossier médical → rapport post-consultation                         */
/* ------------------------------------------------------------------ */

function resume(a: Answers, ctx: ComputeContext): ReportSection {
  const age = compute("age", a, ctx);
  const taille = num(a, "c2.taille");
  const tension = compute("tension", a, ctx);
  const fc = num(a, "c1.fc");
  const spo2 = num(a, "c1.spo2");
  const general: DataLine[] = [
    ...(age ? [{ label: "Âge", value: age.text }] : []),
    ...(taille ? [{ label: "Taille", value: height(taille) }] : []),
    ...data(a, [
      ["Poids", "c2.poids", "kg"],
      ["Tour de cou", "c2.cou", "cm"],
      ["Tour de poitrine", "c2.poitrine", "cm"],
      ["Tour de ventre", "c2.ventre", "cm"],
      ["Niveau de la zone concernée", "c2.zone", "cm"],
      ["Tour de bas ventre", "c2.basventre", "cm"],
      ["Tour de hanches", "c2.hanches", "cm"],
      ["Cuisses (gauche · droite)", "c2.cuisse", "cm"],
      ["Bras (gauche · droite)", "c2.bras_relache", "cm"],
    ]),
    ...(str(a, "c1.ta")
      ? [{ label: "Tension artérielle", value: `${str(a, "c1.ta")} mmHg`, note: tension ? cap(tension.text) : undefined, tone: tension?.tone }]
      : []),
    ...(fc !== null ? [{ label: "FC au repos", value: `${fmt(fc, 0)} bpm`, ...fcNote(fc) }] : []),
    ...(spo2 !== null ? [{ label: "Saturation O2", value: `${fmt(spo2, 0)} %`, note: spo2 >= 95 ? "Normale" : "Basse", tone: (spo2 >= 95 ? "ok" : "warn") as Tone }] : []),
    ...data(a, [
      ["Température", "c1.temp", "°C"],
      ["Glycémie capillaire", "c1.glycemie"],
      ["Groupe sanguin", "a1.groupe"],
    ]),
  ];

  const objectifs = choices(a, "b1.objectifs").map(cap);
  if (str(a, "b1.poids_souhaite"))
    objectifs.push(`Poids souhaité : ${withUnit(str(a, "b1.poids_souhaite"), "kg")}${str(a, "b1.echeance") ? ` (${str(a, "b1.echeance")})` : ""}`);
  else if (str(a, "b1.echeance")) objectifs.push(`Échéance : ${str(a, "b1.echeance")}`);

  return {
    title: "Résumé personnalisé de la consultation",
    blocks: blocks(
      group("Données générales", { t: "data", items: general }),
      group(
        "Objectifs principaux",
        str(a, "b1.motif") && { t: "p", text: `Motif de consultation, dans vos mots : « ${str(a, "b1.motif")} »` },
        { t: "list", items: objectifs },
        str(a, "b1.programmes") && { t: "p", text: `Programmes déjà suivis : ${sentence(lower(str(a, "b1.programmes")))}` },
      ),
    ),
  };
}

function contexte(a: Answers, ctx: ComputeContext): ReportSection {
  // Contexte médical: history, complaints, treatments, allergies, habits.
  const medical: string[] = [];
  for (const m of choices(a, "b3.medicaux")) medical.push(`Antécédent : ${lower(m)}`);
  if (str(a, "b3.medicaux_dates")) medical.push(cap(str(a, "b3.medicaux_dates")));
  if (str(a, "b3.chirurgicaux")) medical.push(`Antécédents chirurgicaux : ${lower(str(a, "b3.chirurgicaux"))}`);
  for (const r of PLAINTES_ROWS) {
    const c = (col: string) => cell(a, "b2.plaintes", r.key, col);
    if (c("present") !== "1" && !c("remarques")) continue;
    const parts = [c("depuis") && `depuis ${c("depuis")}`, c("intensite") && `intensité ${c("intensite")}/10`].filter(Boolean).join(", ");
    medical.push(`${r.label}${parts ? ` (${parts})` : ""}${c("remarques") ? ` — ${lower(c("remarques"))}` : ""}`);
  }
  const traitements = Array.from({ length: 4 }, (_, i) => `r${i + 1}`)
    .map((r) => ["nom", "dose", "depuis", "impact"].map((c) => cell(a, "b4.traitements", r, c)))
    .filter((cells) => cells[0]);
  for (const [nom, dose, depuis, impact] of traitements)
    medical.push(`Traitement : ${nom}${dose ? ` ${dose}` : ""}${depuis ? `, depuis ${depuis}` : ""}${impact ? ` — ${lower(impact)}` : ""}`);
  const allergies = choices(a, "b4.allergies");
  if (allergies.length)
    medical.push(
      allergies.length === 1 && allergies[0] === "Aucune connue"
        ? "Aucune allergie ni intolérance connue"
        : `Allergies et intolérances : ${joinFr(allergies.filter((x) => x !== "Aucune connue").map(lower))}${str(a, "b4.reaction") ? ` (${str(a, "b4.reaction")})` : ""}`,
    );
  if (str(a, "b4.exclus")) medical.push(`Aliments non aimés ou exclus : ${lower(str(a, "b4.exclus"))}`);
  const habits = [
    str(a, "b4.tabac") && `tabac : ${lower(str(a, "b4.tabac"))}`,
    str(a, "b4.alcool") && `alcool : ${lower(str(a, "b4.alcool"))}`,
    str(a, "b4.cafe") && `café : ${lower(str(a, "b4.cafe"))}`,
    str(a, "b4.the") && `thé : ${lower(str(a, "b4.the"))}`,
    str(a, "b4.sucrees") && `boissons sucrées : ${lower(str(a, "b4.sucrees"))}`,
    str(a, "b4.autre_conso") && lower(str(a, "b4.autre_conso")),
  ].filter(Boolean) as string[];
  if (habits.length) medical.push(cap(habits.join(", ")));
  const gyneco = [
    ["Gestes · pares", "b3.gestes"],
    ["Césariennes", "b3.cesariennes"],
    ["Diabète gestationnel", "b3.diabete_gesta"],
    ["HTA gravidique", "b3.hta_gravidique"],
    ["Contraception", "b3.contraception"],
    ["Cycle", "b3.cycle"],
    ["Cycle régulier", "b3.regulier"],
    ["Ménopause · allaitement", "b3.menopause"],
    ["Projet de grossesse", "b3.projet_grossesse"],
    ["Grossesse en cours", "b3.grossesse"],
    ["Terme", "b3.terme"],
  ]
    .filter(([, k]) => str(a, k))
    .map(([l, k]) => `${l} : ${str(a, k)}${k === "b3.terme" ? " SA" : ""}`);
  medical.push(...gyneco);
  const yes = [1, 2, 3, 4, 5, 6, 7].filter((q) => cell(a, "a4.parq", `q${q}`, "r") === "Oui").length;
  if (yes) medical.push(`Questionnaire d’aptitude PAR-Q+ : ${yes} réponse${yes > 1 ? "s" : ""} positive${yes > 1 ? "s" : ""}, évaluation médicale réalisée`);

  const familiaux = [
    ["mere", "Mère"],
    ["pere", "Père"],
    ["fratrie", "Frères et sœurs"],
    ["autre", "Autre"],
  ]
    .map(([row, label]) => {
      const names = (
        [
          ["diabete", "diabète"],
          ["hta", "hypertension"],
          ["cardio", "maladie cardiaque"],
          ["cancer", "cancer"],
          ["thyroide", "thyroïde"],
        ] as const
      )
        .filter(([col]) => cell(a, "b3.familiaux", row, col) === "1")
        .map(([, n]): string => n);
      if (cell(a, "b3.familiaux", row, "autre")) names.push(cell(a, "b3.familiaux", row, "autre"));
      return names.length ? `${label} : ${names.join(", ")}` : "";
    })
    .filter(Boolean);

  const vie = [
    str(a, "a1.profession") && `Profession : ${lower(str(a, "a1.profession"))}`,
    str(a, "a1.famille") && `Situation familiale : ${lower(str(a, "a1.famille"))}`,
    str(a, "b5.activite") && `Activité physique : ${lower(str(a, "b5.activite"))}`,
    str(a, "b5.marche") && `Marche : ${lower(str(a, "b5.marche"))}`,
    str(a, "b5.assis") && `${withUnit(str(a, "b5.assis"), "h")} assise par jour`,
    str(a, "b5.sommeil") && `Sommeil : ${lower(str(a, "b5.sommeil"))}`,
    str(a, "b5.stress") && `Stress perçu : ${str(a, "b5.stress")}/10`,
    str(a, "b5.eau") && `Eau bue : ${withUnit(str(a, "b5.eau"), "L par jour")}`,
    str(a, "b5.jeune") && `Jeûne · Ramadan : ${lower(str(a, "b5.jeune"))}`,
    str(a, "b5.repas_qui") && `Repas préparés par : ${lower(str(a, "b5.repas_qui"))}`,
    str(a, "b5.repas_ou") && `Repas pris : ${lower(str(a, "b5.repas_ou"))}`,
    str(a, "b5.budget") && `Budget · temps · matériel : ${lower(str(a, "b5.budget"))}`,
    ...lines(str(a, "b9.mode_vie")),
  ].filter(Boolean) as string[];

  const moments: [string, string][] = [
    ["reveil", "Réveil"],
    ["petitdej", "Petit-déjeuner"],
    ["collation_matin", "Collation du matin"],
    ["dejeuner", "Déjeuner"],
    ["collation_aprem", "Collation de l’après-midi"],
    ["diner", "Dîner"],
    ["soiree", "Soirée"],
    ["grignotage", "Grignotage · envies"],
  ];
  const journee = moments
    .map(([row, label]) => {
      const [mange, lecture] = [cell(a, "b6.journee", row, "mange"), cell(a, "b6.journee", row, "lecture")];
      return mange || lecture ? `${label} : ${mange}${lecture ? ` — ${lower(lecture)}` : ""}` : "";
    })
    .filter(Boolean);
  const points = choices(a, "b6.points");
  const hydra = compute("hydratation", a, ctx);
  const hydraTips = lines(str(a, "b9.hydratation"));
  if (!hydraTips.length && (journee.length || hydra)) hydraTips.push("Manger dès que la faim apparaît — ne jamais sauter de repas");

  const scores: DataLine[] = [];
  for (const s of ["fss", "isi", "pss"] as const) {
    const r = scoreQuestionnaire(a, `b7.${s}`, s);
    if (r) {
      const [value, note] = r.text.split(" · ");
      scores.push({ label: { fss: "Fatigue (FSS)", isi: "Sommeil (ISI)", pss: "Stress perçu (PSS-10)" }[s], value, note: cap(note), tone: r.tone });
    }
  }
  const echelle = (row: string, label: string) => {
    const v = cell(a, "b7.echelles", row, "valeur");
    const z = cell(a, "b7.echelles", row, "zone");
    return v || z ? [{ label, value: v ? `${v}/10` : "", note: z ? cap(z) : undefined }] : [];
  };
  scores.push(
    ...echelle("energie", "Énergie générale"),
    ...echelle("eva1", "Douleur (EVA)"),
    ...echelle("eva2", "Douleur (EVA), 2ᵉ zone"),
    ...echelle("ballonnements", "Ballonnements"),
    ...echelle("reflux", "Reflux · brûlures"),
    ...echelle("abdo", "Douleurs abdominales"),
  );
  if (str(a, "b7.bristol")) scores.push({ label: "Transit (échelle de Bristol)", value: `type ${str(a, "b7.bristol")}` });

  return {
    title: "Mode de vie, contexte clinique & habitudes",
    blocks: blocks(
      group("Contexte médical", { t: "list", items: medical }, warnBoxes(str(a, "b9.contexte_alertes")), str(a, "e4.alertes") && warnBoxes(str(a, "e4.alertes"))),
      familiaux.length > 0 && [{ t: "label", text: "Antécédents familiaux :" }, { t: "list", items: familiaux }],
      warnBoxes(str(a, "b9.familiaux_alerte")),
      group("Mode de vie & activité physique", { t: "list", items: vie }),
      group(
        "Habitudes alimentaires",
        journee.length > 0 && [{ t: "label", text: "Votre journée type" }, { t: "list", items: journee }],
        points.length > 0 && { t: "p", text: `Points relevés : ${joinFr(points.map(lower))}.` },
        str(a, "b6.lecture") && { t: "p", text: sentence(str(a, "b6.lecture")) },
        warnBoxes(str(a, "b9.alimentation_alertes")),
        hydra && { t: "data", items: [{ label: "Hydratation recommandée", value: hydra.text.replace(" L/jour", " litres d’eau par jour") }] },
        { t: "list", items: hydraTips },
      ),
      group("Fatigue, sommeil, stress & symptômes", { t: "data", items: scores }),
      group("À noter", str(a, "b8.specifique") && { t: "p", text: sentence(str(a, "b8.specifique")) }),
    ),
  };
}

function biologie(a: Answers, ctx: ComputeContext): ReportSection {
  const sources: string[] = [];
  const labo = [str(a, "d1.labo"), str(a, "d1.date") && `prélevé le ${formatDate(str(a, "d1.date"))}`, str(a, "d1.prescripteur") && `validé par ${str(a, "d1.prescripteur")}`]
    .filter(Boolean)
    .join(" — ");
  if (labo) sources.push(`Laboratoire ${labo}${str(a, "d1.jeun") === "Oui" ? " (à jeun)" : ""}`);

  const out: Block[] = [];
  let n = 0;
  const commentaryOf = (row: string) => {
    const c = (col: string) => cell(a, "d4.groupes", row, col);
    const interp = lines(c("interpretation"));
    return blocks(
      interp.length > 0 && [{ t: "label", text: "Interprétation médicale :" }, { t: "list", items: interp }],
      warnBoxes(c("alerte")),
      keyBoxes(c("conseil")),
    );
  };

  for (const g of BIO_GROUPS) {
    const rows = BIO_ROWS.filter((r) => r.group === g.label)
      .map((r) => ({ r, c: (col: string) => cell(a, "d1.bio", r.key, col) }))
      .filter(({ c }) => c("resultat"));
    const checks = rows.map(({ r, c }) => {
      const warn = c("statut") === "À surveiller";
      const status = c("statut") ? (warn ? "À surveiller" : "Normal") : "";
      const note = [status, c("norme") && `norme ${c("norme")}`].filter(Boolean).join(", ");
      const comment = [c("interpretation"), c("conduite")].filter(Boolean).map(sentence).join(" ");
      return { ok: !warn, text: `${r.label} : ${c("resultat")}${note ? ` — ${note}` : ""}.${comment ? ` ${comment}` : ""}` };
    });
    if (g.key === "glycemie") {
      const homa = compute("homa", a, ctx);
      if (homa) checks.push({ ok: homa.tone === "ok", text: `HOMA-IR : ${homa.text.replace(" · ", " — ")}.` });
    }
    const extra = commentaryOf(g.key);
    if (!checks.length && !extra.length) continue;
    const titre = cell(a, "d4.groupes", g.key, "titre");
    out.push({ t: "h", text: `${++n}. ${g.label}${titre ? ` — ${titre}` : ""}` }, ...blocks({ t: "checks", items: checks }), ...extra);
  }

  for (const r of IMAGING_ROWS) {
    const c = (col: string) => cell(a, "d2.imagerie", r.key, col);
    const extra = commentaryOf(r.key);
    if (!c("conclusion") && !c("interpretation") && !extra.length) continue;
    const who = [c("centre"), c("date")].filter(Boolean).join(" — ");
    if (who) sources.push(`${r.label} : ${who}`);
    const titre = cell(a, "d4.groupes", r.key, "titre");
    const ok = c("statut") !== "À surveiller";
    out.push(
      { t: "h", text: `${++n}. ${r.label}${titre ? ` — ${titre}` : ""}` },
      ...blocks(
        { t: "checks", items: lines(c("conclusion")).map((text) => ({ ok, text: sentence(text) })) },
        paragraphs(c("interpretation")).map((p): Block => ({ t: "p", text: p })),
      ),
      ...extra,
    );
  }

  return {
    title: "Analyse biologique détaillée",
    blocks: blocks(
      sources.map((s): Block => ({ t: "p", text: s })),
      out,
      group("Synthèse des bilans", paragraphs(str(a, "d3.interpretation")).map((p): Block => ({ t: "p", text: p }))),
    ),
  };
}

function corporel(a: Answers, ctx: ComputeContext): ReportSection {
  const imc = compute("imc", a, ctx);
  const whtr = compute("whtr", a, ctx);
  const whr = compute("whr", a, ctx);
  const ventre = compute("ventre", a, ctx);
  const split = (text: string) => {
    const [value, ...note] = text.split(" · ");
    return { value, note: note.length ? cap(note.join(" · ")) : undefined };
  };
  const compo = data(a, [
    ["Pourcentage de masse grasse", "c2.mg_pct", "%"],
    ["Masse grasse", "c2.mg_kg", "kg"],
    ["Masse maigre", "c2.mm_kg", "kg"],
    ["Eau", "c2.eau_pct", "%"],
    ["Graisse viscérale", "c2.visceral"],
  ]);
  if (str(a, "c2.mg_lecture") && compo.length) compo[0] = { ...compo[0], note: cap(str(a, "c2.mg_lecture")) };
  const besoins: DataLine[] = [];
  for (const [label, name] of [
    ["Métabolisme de base", "mb"],
    ["Dépense énergétique totale", "dt"],
  ] as const) {
    const c = compute(name, a, ctx);
    if (c) besoins.push({ label, value: c.text });
  }
  besoins.push(
    ...data(a, [
      ["Apport cible", "c3.apport", "kcal par jour"],
      ["Protéines", "c3.proteines", "g par jour"],
    ]),
  );
  let n = 0;
  const numbered = (title: string, ...add: (Maybe | Maybe[])[]) => {
    const content = blocks(...add);
    return content.length ? [{ t: "h", text: `${++n}. ${title}` } as Block, ...content] : [];
  };
  return {
    title: "Bilan corporel & métabolique",
    blocks: blocks(
      numbered(
        "Indice de Masse Corporelle (IMC)",
        imc && { t: "data", items: [{ label: "IMC", ...split(imc.text.replace(" · ", " · Classification OMS : ")), tone: imc.tone }] },
        imc && commentary(a, "imc"),
      ),
      numbered("Composition corporelle", { t: "data", items: compo }, compo.length > 0 && commentary(a, "composition")),
      numbered(
        "Indices métaboliques",
        {
          t: "data",
          items: [
            ...(ventre ? [{ label: "Tour de ventre", ...split(ventre.text), tone: ventre.tone }] : []),
            ...(whtr ? [{ label: "Tour de ventre / Taille (WHtR)", ...split(whtr.text), tone: whtr.tone }] : []),
            ...(whr ? [{ label: "Tour de ventre / Hanches (WHR)", ...split(whr.text), tone: whr.tone }] : []),
          ],
        },
        (whtr || whr) && commentary(a, "indices"),
      ),
      numbered("Besoins énergétiques", { t: "data", items: besoins }),
    ),
  };
}

function cardio(a: Answers, ctx: ComputeContext): ReportSection {
  const age = ageAt(str(a, "a1.naissance"), ctx.date);
  const fc = num(a, "c1.fc");
  const zones = (["zone1", "zone2", "zone3"] as const).map((z) => compute(z, a, ctx));
  const lines1: DataLine[] = [];
  if (age !== null) lines1.push({ label: "Fréquence cardiaque maximale théorique (FCM)", value: `${220 - age} bpm`, note: `220 − ${age}` });
  if (zones[0]) lines1.push({ label: "Zone cible 60–75 % (perte de graisse)", value: zones[0].text });
  if (zones[1]) lines1.push({ label: "Zone 75–80 % (performance)", value: zones[1].text });
  if (zones[2]) lines1.push({ label: "Zone 80–90 % (HIT, avancé)", value: zones[2].text });
  if (fc !== null) lines1.push({ label: "FC au repos", value: `${fmt(fc, 0)} bpm`, ...fcNote(fc) });
  if (str(a, "c3.medicament_fc")) lines1.push({ label: "Médicament modifiant la FC", value: str(a, "c3.medicament_fc") });

  const ird = compute("ird", a, ctx);
  const [p0, p1, p2] = ["c4.p0", "c4.p1", "c4.p2"].map((k) => str(a, k));
  return {
    title: "Données cardiovasculaires & zones d’entraînement",
    blocks: blocks(
      { t: "data", items: lines1 },
      lines1.length > 0 && commentary(a, "fc"),
      group(
        "Test Ruffier-Dickson",
        ird && {
          t: "data",
          items: [
            { label: "FC initiale au repos", value: `${p0} bpm` },
            { label: "FC après 30 squats", value: `${p1} bpm` },
            { label: "FC après 1 min de récupération", value: `${p2} bpm` },
            { label: "IRD", value: `(${p0} + ${p1} + ${p2} − 200) / 10 = ${ird.text.split(" · ")[0]}`, note: cap(ird.text.split(" · ")[1] ?? ""), tone: ird.tone },
          ],
        },
        ird && commentary(a, "ruffier"),
      ),
    ),
  };
}

function fonctionnel(a: Answers): ReportSection {
  const test = (row: string) => ["resultat", "qualite", "interpretation"].map((c) => cell(a, "c4.tests", row, c));
  const obs: string[] = [];
  for (const [row, label] of [
    ["squat", "Squat"],
    ["ohsquat", "Overhead squat"],
    ["scapulaire", "Mobilité scapulaire"],
    ["cheville", "Dorsiflexion de cheville"],
    ["hanche", "Mobilité de hanche"],
    ["autre", "Autre test"],
  ]) {
    const [res, qual, interp] = test(row);
    if (res || qual || interp) obs.push(`${label} : ${[res, qual, interp].filter(Boolean).map(lower).join(" — ")}`);
  }
  for (const p of choices(a, "c5.posture")) obs.push(cap(p));
  obs.push(...lines(str(a, "c5.observations")));

  const testBlock = (row: string, title: string, fallback: DataLine[]) => {
    const [res, qual, interp] = test(row);
    const items = fallback.length ? fallback : res || qual ? [{ label: "Résultat", value: [res, qual].filter(Boolean).join(" — ") }] : [];
    return group(title, { t: "data", items }, interp && { t: "p", text: sentence(interp) }, items.length > 0 && commentary(a, row));
  };

  const davies = ["c4.davies1", "c4.davies2", "c4.davies3"].map((k) => str(a, k));
  const stopped = list(a, "c4.davies_arret").length > 0;
  const daviesLines: DataLine[] = davies
    .map((v, i) => ({
      label: `${["1er", "2ème", "3ème"][i]} intervalle (15 sec)`,
      value: v ? `${v} répétitions` : "",
      note: i === 2 && stopped ? "n’a pas pu tenir les 15 secondes" : undefined,
    }))
    .filter((d) => d.value);

  const planche = num(a, "c4.tests.planche.resultat");
  const plancheLines: DataLine[] =
    planche !== null
      ? [
          {
            label: "Durée tenue",
            value: `${fmt(planche, 0)} secondes`,
            note: planche >= 60 ? "Satisfaisant (norme : 60 sec minimum)" : `Insuffisant (norme : 60 sec minimum)`,
            tone: planche >= 60 ? "ok" : "warn",
          },
        ]
      : [];

  const abdo: DataLine[] = [
    ...data(a, [
      ["Inspection · cicatrices", "c6.inspection"],
      ["Bombement à l’effort", "c6.bombement"],
      ["Respiration", "c6.respiration"],
      ["Contrôle du transverse", "c6.transverse"],
      ["Hernie : siège", "c6.hernie_siege"],
      ["Hernie réductible", "c6.reductible"],
      ["Taille de la hernie", "c6.hernie_taille", "cm"],
      ["Douleur de la hernie", "c6.hernie_eva"],
    ]),
    ...(list(a, "c6.fuites").length ? [{ label: "Fuites urinaires", value: joinFr(list(a, "c6.fuites").map(lower)) }] : []),
    ...(["repos", "tete", "profondeur"] as const)
      .map((row) => {
        const v = ["dessus", "niveau", "sous"].map((c) => cell(a, "c6.diastasis", row, c));
        return v.some(Boolean)
          ? {
              label: `Diastasis, ${{ repos: "largeur au repos", tete: "largeur tête levée", profondeur: "profondeur" }[row]}`,
              value: `au-dessus ${v[0] || "—"} · ombilic ${v[1] || "—"} · sous ${v[2] || "—"}`,
            }
          : null;
      })
      .filter((d): d is DataLine => !!d),
  ].map((d) => (d.label === "Douleur de la hernie" ? { ...d, value: `${d.value}/10` } : d));

  return {
    title: "Analyse fonctionnelle posturale & musculaire",
    blocks: blocks(
      group("Observations posturales", { t: "list", items: obs }, obs.length > 0 && commentary(a, "posture")),
      group("Test Davies — Force & endurance haut du corps", { t: "data", items: daviesLines }, daviesLines.length > 0 && commentary(a, "davies")),
      testBlock("planche", "Test de gainage — Planche", plancheLines),
      testBlock("pushup", "Test Push-up", []),
      testBlock("sorensen", "Test de Sorensen — Extenseurs du dos", []),
      testBlock("pullup", "Test Pull-up", []),
      group(
        "Abdomen, paroi & plancher pelvien",
        { t: "data", items: abdo },
        str(a, "c6.plancher") && { t: "p", text: sentence(str(a, "c6.plancher")) },
        str(a, "c6.reductible") === "Non" && {
          t: "box",
          tone: "alert",
          text: "Hernie non réductible : en cas de douleur brutale, de bosse dure qui ne rentre plus ou de vomissements, consultez en urgence.",
        },
        abdo.length > 0 && commentary(a, "abdomen"),
      ),
      group("À noter", str(a, "c8.specifique") && { t: "p", text: sentence(str(a, "c8.specifique")) }),
    ),
  };
}

function interpretation(a: Answers): ReportSection {
  const problems = Array.from({ length: 6 }, (_, i) => `r${i + 1}`)
    .map((r) => ["probleme", "priorite", "plan"].map((c) => cell(a, "e1.problemes", r, c)))
    .filter(([p]) => p)
    .map(([p, prio, plan]) => `${cap(p)}${plan ? ` — ${lower(plan)}` : ""}${prio === "Urgent" ? " (urgent)" : ""}`);
  const objectifs = Array.from({ length: 6 }, (_, i) => `r${i + 1}`)
    .map((r) => ["objectif", "depart", "m1", "m3", "m6", "indicateur"].map((c) => cell(a, "e3.objectifs", r, c)))
    .filter(([o]) => o)
    .map(([o, d, m1, m3, m6, ind]) => {
      const steps = [d && `départ ${d}`, m1 && `M1 ${m1}`, m3 && `M3 ${m3}`, m6 && `M6 ${m6}`].filter(Boolean).join(" → ");
      return `${cap(o)}${steps ? ` : ${steps}` : ""}${ind ? ` (${lower(ind)})` : ""}`;
    });
  const risques = choices(a, "e4.risques");
  const interp = paragraphs(str(a, "e2.interpretation"));
  return {
    title: "Interprétation globale",
    blocks: blocks(
      interp.map((p): Block => ({ t: "p", text: p })),
      problems.length > 0 && [
        ...(interp.length ? [] : [{ t: "p", text: "Les points qui freinent aujourd’hui votre progression :" } as Block]),
        { t: "list", items: problems },
      ],
      keyBoxes(str(a, "e2.atouts")),
      risques.length > 0 && { t: "p", text: `Niveaux de risque à suivre : ${joinFr(risques.map(lower))}.` },
      group("Objectifs mesurables", { t: "list", items: objectifs }),
    ),
  };
}

function plan(a: Answers): ReportSection {
  const priorites = ["r1", "r2", "r3"].flatMap((r, i) => {
    const c = (col: string) => cell(a, "f9.priorites", r, col);
    return group(`Priorité ${i + 1}${c("titre") ? ` — ${c("titre")}` : ""}`, keyBoxes(c("encadre")), { t: "list", items: lines(c("conseils")) });
  });

  const rythme = [
    str(a, "f1.seances") && `${str(a, "f1.seances")} séance${Number(str(a, "f1.seances")) > 1 ? "s" : ""} par semaine`,
    str(a, "f1.jours") && str(a, "f1.jours"),
    str(a, "f1.duree") && str(a, "f1.duree"),
    str(a, "f1.zone") && `zone ${withUnit(str(a, "f1.zone"), "bpm")}`,
  ].filter(Boolean);
  const train: string[] = [];
  if (rythme.length) train.push(`Rythme : ${rythme.join(" — ")}`);
  const types = choices(a, "f1.types");
  if (types.length) train.push(`Contenu : ${joinFr(types.map(lower))}`);
  for (const [row, label] of [
    ["p1", "Phase 1 (semaines 1 à 4)"],
    ["p2", "Phase 2 (semaines 5 à 12)"],
    ["p3", "Phase 3 (mois 4 à 6)"],
  ]) {
    const v = ["contenu", "charge", "objectifs"].map((c) => cell(a, "f1.phases", row, c)).filter(Boolean);
    if (v.length) train.push(`${label} : ${v.map(lower).join(" — ")}`);
  }
  const modules = [
    ["diastasis", "Rééducation abdominale · diastasis"],
    ["grossesse", "Grossesse · post-partum"],
    ["smop", "SMOP · cycle hormonal"],
    ["fibro", "Fibromyalgie"],
    ["ponderale", "Insuffisance pondérale"],
    ["medicaments", "Médicaments à impact sportif"],
    ["propre", "Module personnalisé"],
  ]
    .filter(([row]) => cell(a, "f2.modules", row, "actif") === "1" || cell(a, "f2.modules", row, "notes"))
    .map(([row, label]) => `Module ${label}${cell(a, "f2.modules", row, "notes") ? ` — ${lower(cell(a, "f2.modules", row, "notes"))}` : ""}`);
  train.push(...modules, ...lines(str(a, "f9.entrainement")));
  const contre = choices(a, "f1.contre");
  const showTraining = train.length > 0 || str(a, "f9.entrainement_intro");

  const recommandations = ["r1", "r2", "r3"].flatMap((r) => {
    const c = (col: string) => cell(a, "f9.recommandations", r, col);
    return c("titre") || c("conseils") || c("encadre")
      ? group(c("titre") || "Recommandations", { t: "list", items: lines(c("conseils")) }, keyBoxes(c("encadre")))
      : [];
  });

  const nutrition: DataLine[] = data(a, [
    ["Objectif", "f3.objectif"],
    ["Apport", "f3.apport", "kcal par jour"],
    ["Protéines", "f3.proteines", "g par jour"],
    ["Eau", "f3.eau", "litres par jour"],
    ["Programme alimentaire personnalisé", "f3.programme"],
  ]);

  const complements = [
    ["supergreen", "Supergreen Delvia", "soutien digestif, énergie"],
    ["superboost", "Superboost Delvia", "énergie, vitalité et performance à l’effort"],
    ["proteine", "Super Protéine Delvia", "100 % végétale, sans lactose : masse musculaire et récupération"],
    ["magnesium", "Magnésium bisglycinate", "le soir : crampes, stress, sommeil"],
    ["omega3", "Oméga-3", "anti-inflammatoire, cholestérol"],
    ["vitd", "Vitamine D3 + K2", "après dosage de la vitamine D"],
    ["fer", "Fer bisglycinate + vitamine C", "après ferritine, une prise le matin un jour sur deux"],
    ["folique", "Acide folique", "projet de grossesse, après validation gynécologique"],
    ["probiotiques", "Probiotiques · collagène · curcuma + pipérine", "intestin, tendons, articulations"],
    ["inositol", "Myo-inositol · zinc + sélénium", "cycle, insulino-résistance"],
    ["autre", "Autre complément", ""],
  ]
    .filter(([row]) => cell(a, "f5.complements", row, "prescrit") === "1")
    .map(([row, label, why]) => {
      const dose = cell(a, "f5.complements", row, "dose");
      return `${label}${why ? ` — ${why}` : ""}${dose ? ` (${dose})` : ""}`;
    });

  const orientations = [
    ["cardio", "Cardiologue · Dr Alioune Kane"],
    ["gyneco", "Gynécologue · Dr Soukaina"],
    ["ortho", "Orthopédiste · Dr Ryan"],
    ["chirurgien", "Chirurgien partenaire PAF"],
    ["fatou", "Dr Fatou"],
    ["neuro", "Neurologue · neuropsychologue"],
    ["psy", "Médecin psychothérapeute intégratif"],
    ["nutri", "Nutritionniste PAF"],
    ["autre", "Autre spécialiste"],
  ]
    .filter(([row]) => cell(a, "f6.orientations", row, "indique") === "1")
    .map(([row, label]) => {
      const [motif, delai] = [cell(a, "f6.orientations", row, "motif"), cell(a, "f6.orientations", row, "delai")];
      return `${label}${motif ? ` — ${lower(motif)}` : ""}${delai ? ` (${delai})` : ""}`;
    });

  return {
    title: "Plan d’action & recommandations",
    blocks: blocks(
      priorites,
      showTraining && [
        { t: "h", text: "Programme d’entraînement" },
        {
          t: "box",
          tone: "info",
          text:
            str(a, "f9.entrainement_intro") ||
            "Une stratégie d’entraînement personnalisée a été mise en place et discutée avec Coach Alioune. Elle est adaptée à votre profil, à vos objectifs et aux résultats de cette consultation.",
        },
        ...blocks({ t: "list", items: train }),
        ...(contre.length ? [{ t: "box", tone: "warn", text: `Exercices à éviter pour l’instant : ${joinFr(contre.map(lower))}.` } as Block] : []),
        ...warnBoxes(str(a, "f1.adaptations")),
      ],
      group("Nutrition", { t: "data", items: nutrition }, keyBoxes(str(a, "f3.regles"))),
      recommandations,
      group("Stress & récupération", { t: "list", items: choices(a, "f4.stress").map(cap) }),
      group("Compléments recommandés", { t: "list", items: complements }),
      group("Orientations vers un spécialiste", { t: "list", items: orientations }),
      list(a, "f7.consignes").length > 0 && [
        { t: "h", text: "Consignes de sécurité" },
        {
          t: "box",
          tone: "alert",
          title: "Arrêtez l’effort et consultez sans attendre",
          text: "Douleur ou oppression dans la poitrine, malaise, palpitations, essoufflement anormal, sifflements qui ne cèdent pas · pour une hernie : douleur brutale, bosse dure qui ne rentre plus, vomissements · en grossesse : saignement, contractions, perte de liquide.",
        },
      ],
    ),
  };
}

function prochaine(a: Answers): ReportSection[] {
  const keys = lines(str(a, "f9.points_cles"));
  const etapes = [
    ["semaine", "Cette semaine"],
    ["deux", "Sous 2 semaines"],
    ["mois", "Sous 1 mois"],
    ["planifier", "À planifier"],
    ["suivi", "De M1 à M6"],
  ]
    .filter(([row]) => cell(a, "f8.etapes", row, "quoi"))
    .map(([row, label]) => `${label} : ${lower(cell(a, "f8.etapes", row, "quoi"))}`);
  const can = lines(str(a, "f9.prochaine_liste"));
  return [
    { title: "Points clés importants", blocks: keys.map((k): Block => ({ t: "box", tone: "key", text: k })) },
    {
      title: "Prochaine étape",
      blocks: blocks(
        paragraphs(str(a, "f9.prochaine")).map((p): Block => ({ t: "p", text: p })),
        can.length > 0 && [{ t: "p", text: "Avec un accompagnement structuré chez Peak Athletic Force, nous pouvons :" }, { t: "list", items: can }],
        { t: "list", items: etapes },
      ),
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Mon suivi PAF                                                       */
/* ------------------------------------------------------------------ */

const showIndicator = (v: number | null | undefined, digits: number, unit: string) =>
  v === null || v === undefined ? "" : `${fmt(v, digits)}${unit && !unit.startsWith("/") ? ` ${unit}` : unit}`;

function evolution(now: number | null, before: number | null | undefined, lowerIsBetter: boolean): string {
  if (now === null || before === null || before === undefined) return "";
  const diff = now - before;
  if (Math.abs(diff) < 1e-9) return "= stable";
  return `${diff > 0 ? "↗ en hausse" : "↘ en baisse"}${(lowerIsBetter ? diff < 0 : diff > 0) ? " ✓" : ""}`;
}

function suiviSections(a: Answers, ctx: ComputeContext, history: History | undefined): ReportSection[] {
  const now = indicators(a, ctx);
  const cibles: Partial<Record<keyof Indicators, number | null>> = {
    poids: num(a, "s8.poids"),
    mg: num(a, "s8.mg_pct"),
    ventre: num(a, "s8.ventre"),
    whtr: num(a, "s8.whtr"),
    ird: num(a, "s8.ird"),
    fc: num(a, "s8.fc"),
    planche: num(a, "s8.planche"),
    energie: num(a, "s8.energie"),
  };
  const rows = INDICATOR_LABELS.map((i) => {
    const values = [history?.depart?.[i.key], history?.previous?.[i.key], now[i.key], cibles[i.key]];
    return { i, values, evo: evolution(now[i.key], history?.previous?.[i.key], i.lowerIsBetter) };
  }).filter((r) => r.values.some((v) => v !== null && v !== undefined));

  const reading = plafond(now, history?.previous);
  const status = str(a, "s6.statut") || reading?.status || "";
  const explanation: Record<string, string> = {
    "En bonne voie": "Le poids baisse d’au moins 1 % sur 4 semaines : on poursuit le protocole.",
    "Le corps change": "La balance bouge peu, mais les mensurations et la graisse baissent : c’est une recomposition.",
    "Plafonnée : on ajuste": "Ni le poids ni les mensurations ne bougent : nous analysons les causes et ajustons le programme.",
  };

  const variation = compute("variation", a, ctx);
  const mesures: DataLine[] = [
    ...data(a, [["Poids", "s2.poids", "kg"]]).map((d) => (variation ? { ...d, note: variation.text.split(" depuis")[0], tone: variation.tone } : d)),
    ...(["imc", "whtr", "whr"] as const).flatMap((n) => {
      const c = compute(n, a, ctx);
      if (!c) return [];
      const [value, ...note] = c.text.split(" · ");
      return [{ label: { imc: "IMC", whtr: "WHtR", whr: "WHR" }[n], value, note: cap(note.join(" · ")), tone: c.tone }];
    }),
    ...data(a, [
      ["Masse grasse", "s2.mg_pct", "%"],
      ["Masse grasse", "s2.mg_kg", "kg"],
      ["Masse maigre", "s2.mm_kg", "kg"],
      ["Tour de cou", "s2.cou", "cm"],
      ["Tour de poitrine", "s2.poitrine", "cm"],
      ["Tour de ventre", "s2.ventre", "cm"],
      ["Niveau de la zone concernée", "s2.zone", "cm"],
      ["Tour de bas ventre", "s2.basventre", "cm"],
      ["Tour de hanches", "s2.hanches", "cm"],
      ["Cuisses (gauche · droite)", "s2.cuisse", "cm"],
      ["Bras (gauche · droite)", "s2.bras", "cm"],
      ["Tension artérielle", "s2.ta", "mmHg"],
      ["FC au repos", "s2.fc", "bpm"],
      ["Saturation O2", "s2.spo2", "%"],
    ]),
  ];
  const ird = compute("ird", a, ctx);
  const tests: DataLine[] = [
    ...(ird
      ? [{ label: "Ruffier-Dickson", value: `P0 ${str(a, "s3.p0")} · P1 ${str(a, "s3.p1")} · P2 ${str(a, "s3.p2")} bpm`, note: `IRD ${ird.text.replace(" · ", ", ")}`, tone: ird.tone }]
      : []),
    ...data(a, [
      ["Davies", "s3.davies"],
      ["Push-up", "s3.pushup"],
      ["Planche", "s3.planche", "secondes"],
      ["Sorensen", "s3.sorensen", "secondes"],
      ["Pull-up", "s3.pullup", "répétitions"],
      ["Squat · overhead squat", "s3.squat"],
      ["Mobilité scapulaire", "s3.scapulaire"],
      ["Dorsiflexion (gauche · droite)", "s3.cheville"],
      ["Diastasis", "s3.diastasis"],
      ["Bombement à l’effort", "s3.bombement"],
    ]),
    ...(str(a, "s3.hernie_eva") ? [{ label: "Douleur de la hernie", value: `${str(a, "s3.hernie_eva")}/10` }] : []),
  ];
  const outOf10 = (label: string, key: string, zone?: string): DataLine[] =>
    str(a, key) ? [{ label, value: `${str(a, key)}/10`, note: zone && str(a, zone) ? cap(str(a, zone)) : undefined }] : [];
  const echelles: DataLine[] = [
    ...outOf10("Énergie", "s4.energie"),
    ...outOf10("Douleur (EVA)", "s4.eva1", "s4.eva1_zone"),
    ...outOf10("Douleur (EVA), 2ᵉ zone", "s4.eva2", "s4.eva2_zone"),
    ...outOf10("Ballonnements", "s4.ballonnements"),
    ...outOf10("Reflux · brûlures", "s4.reflux"),
    ...outOf10("Douleurs abdominales", "s4.abdo"),
    ...(["fss", "isi", "pss"] as const).flatMap((s) => {
      const r = scoreQuestionnaire(a, `s4.${s}`, s);
      if (!r) return [];
      const [value, note] = r.text.split(" · ");
      return [{ label: { fss: "Fatigue (FSS)", isi: "Sommeil (ISI)", pss: "Stress perçu (PSS-10)" }[s], value, note: cap(note), tone: r.tone }];
    }),
  ];
  const realisees = num(a, "s5.realisees");
  const prevues = num(a, "s5.prevues");
  const observance: DataLine[] = [
    ...(realisees !== null && prevues
      ? [
          {
            label: "Séances réalisées",
            value: `${fmt(realisees, 0)} sur ${fmt(prevues, 0)}`,
            note: `${Math.round((realisees / prevues) * 100)} %`,
            tone: (realisees / prevues >= 0.8 ? "ok" : "warn") as Tone,
          },
        ]
      : data(a, [["Séances réalisées", "s5.realisees"]])),
    ...data(a, [
      ["Marche", "s5.marche", "min par jour"],
      ["Eau", "s5.eau", "litres par jour"],
    ]),
    ...outOf10("Observance alimentaire", "s5.alimentaire"),
  ];

  const skipped = (key: string) => sectionState(a, key) === "skipped";
  const sections: ReportSection[] = [
    {
      title: "Mes chiffres",
      blocks: blocks(
        {
          t: "table",
          head: ["Indicateur", "Départ", "Précédent", "Aujourd’hui", "Cible 6 mois", "Évolution"],
          widths: [27, 13, 14, 14, 15, 17],
          rows: rows.map((r) => [r.i.label, ...r.values.map((v) => showIndicator(v, r.i.digits, r.i.unit)), r.evo]),
        },
        history && history.points.some((p) => p.value !== null) && { t: "chart", title: "Ma courbe de poids", unit: "kg", points: history.points, target: cibles.poids ?? null },
      ),
    },
    {
      title: "Où j’en suis",
      blocks: skipped("S6")
        ? []
        : blocks(
            status && {
              t: "box",
              tone: status.startsWith("Plafonnée") ? "warn" : "key",
              title: status,
              text: reading && reading.status === status ? reading.text : (explanation[status] ?? ""),
            },
            choices(a, "s6.causes").length > 0 && [{ t: "label", text: "Causes analysées :" }, { t: "list", items: choices(a, "s6.causes").map(cap) }],
            choices(a, "s6.decision").length > 0 && [{ t: "label", text: "Décision du médecin :" }, { t: "list", items: choices(a, "s6.decision").map(cap) }],
          ),
    },
    {
      title: "Mon mois",
      blocks: skipped("S7")
        ? []
        : blocks(
            group("Ce qui a bien marché ce mois-ci", { t: "list", items: lines(str(a, "s7.bien")) }),
            group("Ce que nous ajustons", { t: "list", items: lines(str(a, "s7.ajustements")) }),
            group("Mon ressenti", paragraphs(str(a, "s7.ressenti")).map((p): Block => ({ t: "p", text: p }))),
            group("Douleurs rapportées", { t: "list", items: lines(str(a, "s7.douleurs")) }),
          ),
    },
    { title: "Mesures du jour", blocks: skipped("S2") ? [] : blocks({ t: "data", items: mesures }) },
    { title: "Tests", blocks: skipped("S3") ? [] : blocks({ t: "data", items: tests }) },
    { title: "Énergie, symptômes & échelles", blocks: skipped("S4") ? [] : blocks({ t: "data", items: echelles }) },
    { title: "Observance", blocks: skipped("S5") ? [] : blocks({ t: "data", items: observance }) },
    {
      title: "Mon objectif & mes consignes",
      blocks: skipped("S7")
        ? []
        : blocks(
            group("Mon objectif des 4 prochaines semaines", keyBoxes(str(a, "s7.objectif"))),
            group("Mes consignes", { t: "list", items: lines(str(a, "s7.consignes")) }),
            str(a, "s1.prochain") && { t: "data", items: [{ label: "Prochain rendez-vous", value: formatDate(str(a, "s1.prochain")) }] },
          ),
    },
  ];
  return sections.filter((s) => s.blocks.length);
}

/* ------------------------------------------------------------------ */
/* Checking trimestriel                                                */
/* ------------------------------------------------------------------ */

function checkingSections(a: Answers, ctx: ComputeContext, history: History | undefined): ReportSection[] {
  const now = indicators(a, ctx);
  const rows = INDICATOR_LABELS.map((i) => {
    const values = [history?.depart?.[i.key], history?.previous?.[i.key], now[i.key]];
    return { i, values, evo: evolution(now[i.key], history?.previous?.[i.key], i.lowerIsBetter) };
  }).filter((r) => r.values[2] !== null);

  const computed = (name: "imc" | "whtr" | "whr" | "tension", label: string): DataLine[] => {
    const c = compute(name, a, ctx);
    if (!c) return [];
    if (name === "tension") return [{ label, value: `${str(a, "k3.ta")} mmHg`, note: cap(c.text), tone: c.tone }];
    const [value, ...note] = c.text.split(" · ");
    return [{ label, value, note: cap(note.join(" · ")), tone: c.tone }];
  };
  const tension = computed("tension", "Tension artérielle");
  const variation = compute("variation", a, ctx);
  const mesures: DataLine[] = [
    ...data(a, [["Poids", "k3.poids", "kg"]]).map((d) => (variation ? { ...d, note: variation.text.split(" depuis")[0], tone: variation.tone } : d)),
    ...computed("imc", "IMC"),
    ...computed("whtr", "WHtR"),
    ...computed("whr", "WHR"),
    ...data(a, [
      ["Masse grasse", "k3.mg_pct", "%"],
      ["Masse maigre", "k3.mm_kg", "kg"],
      ["Tour de poitrine", "k3.poitrine", "cm"],
      ["Tour de ventre", "k3.ventre", "cm"],
      ["Tour de hanches", "k3.hanches", "cm"],
      ["Cuisses (gauche · droite)", "k3.cuisse", "cm"],
      ["Bras (gauche · droite)", "k3.bras", "cm"],
    ]),
    ...(tension.length ? tension : data(a, [["Tension artérielle", "k3.ta", "mmHg"]])),
    ...data(a, [
      ["FC au repos", "k3.fc", "bpm"],
      ["Saturation O2", "k3.spo2", "%"],
    ]),
  ];
  const ird = compute("ird", a, ctx);
  const tests: DataLine[] = [
    ...(ird
      ? [{ label: "Ruffier-Dickson", value: `P0 ${str(a, "k4.p0")} · P1 ${str(a, "k4.p1")} · P2 ${str(a, "k4.p2")} bpm`, note: `IRD ${ird.text.replace(" · ", ", ")}`, tone: ird.tone }]
      : []),
    ...data(a, [
      ["Planche", "k4.planche", "secondes"],
      ["Sorensen", "k4.sorensen", "secondes"],
      ["Push-up", "k4.pushup", "répétitions"],
      ["Squats en 1 minute", "k4.squats", "répétitions"],
      ["Qualité du squat", "k4.technique"],
      ["Mobilité", "k4.mobilite"],
    ]),
  ];
  const outOf10 = (label: string, key: string, note?: string): DataLine[] =>
    str(a, key) ? [{ label, value: `${str(a, key)}/10`, note: note || undefined }] : [];
  const realisees = num(a, "k5.realisees");
  const prevues = num(a, "k5.prevues");
  const vie: DataLine[] = [
    ...(realisees !== null && prevues
      ? [
          {
            label: "Séances réalisées",
            value: `${fmt(realisees, 0)} sur ${fmt(prevues, 0)}`,
            note: `${Math.round((realisees / prevues) * 100)} %`,
            tone: (realisees / prevues >= 0.8 ? "ok" : "warn") as Tone,
          },
        ]
      : data(a, [["Séances réalisées", "k5.realisees"]])),
    ...data(a, [
      ["Marche", "k5.marche", "min par jour"],
      ["Eau", "k5.eau", "litres par jour"],
    ]),
    ...outOf10("Énergie", "k5.energie"),
    ...outOf10("Qualité du sommeil", "k5.sommeil", str(a, "k5.sommeil_h") && `${str(a, "k5.sommeil_h")} h par nuit`),
    ...(str(a, "k5.sommeil") ? [] : data(a, [["Sommeil", "k5.sommeil_h", "h par nuit"]])),
    ...outOf10("Stress", "k5.stress"),
    ...outOf10("Respect du plan alimentaire", "k5.alimentation"),
  ];
  const alertes = list(a, "k2.alertes").filter((x) => x !== "Aucun");
  const atteinte = str(a, "k6.atteinte");

  const unless = (key: string, ...add: Parameters<typeof blocks>) => (sectionState(a, key) === "skipped" ? [] : blocks(...add));
  return [
    {
      title: "Votre évolution",
      blocks: unless(
        "K3",
        rows.length > 0 && {
          t: "table",
          head: ["Indicateur", "Départ", "Précédent", "Aujourd’hui", "Évolution"],
          widths: [32, 16, 16, 18, 18],
          rows: rows.map((r) => [r.i.label, ...r.values.map((v) => showIndicator(v, r.i.digits, r.i.unit)), r.evo]),
        },
        history && history.points.filter((p) => p.value !== null).length > 1 && {
          t: "chart",
          title: "Votre courbe de poids",
          unit: "kg",
          points: history.points,
          target: null,
          dated: true,
        },
      ),
    },
    {
      title: "Bilan de vos 3 mois",
      blocks: unless(
        "K6",
        atteinte && atteinte !== "Pas d’objectif fixé" && { t: "box", tone: atteinte === "Atteints" ? "key" : "info", text: `Objectifs fixés : ${lower(atteinte)}.` },
        group("Objectifs fixés pour ces 3 mois", { t: "list", items: lines(str(a, "k1.objectifs")) }),
        group("Vos progrès", { t: "list", items: lines(str(a, "k6.progres")) }),
        group("Difficultés rencontrées", { t: "list", items: lines(str(a, "k6.difficultes")) }),
        group("Votre ressenti", paragraphs(str(a, "k6.ressenti")).map((p): Block => ({ t: "p", text: p }))),
      ),
    },
    {
      title: "Votre santé depuis le dernier point",
      blocks: unless(
        "K2",
        { t: "list", items: choices(a, "k2.evenements").map(cap) },
        paragraphs(str(a, "k2.details")).map((p): Block => ({ t: "p", text: p })),
        { t: "data", items: outOf10("Douleur (EVA)", "k2.eva", cap(str(a, "k2.eva_zone"))) },
        alertes.length > 0 && { t: "box", tone: "alert", title: "Signes d’alerte rapportés", text: `${joinFr(alertes)}.` },
        group("Traitements et compléments en cours", { t: "list", items: lines(str(a, "k2.traitements")) }),
        group("Examens faits depuis", { t: "list", items: lines(str(a, "k2.examens")) }),
      ),
    },
    { title: "Mesures du jour", blocks: unless("K3", { t: "data", items: mesures }) },
    { title: "Tests physiques", blocks: unless("K4", { t: "data", items: tests }) },
    {
      title: "Mode de vie & assiduité",
      blocks: unless("K5", { t: "data", items: vie }, paragraphs(str(a, "k5.habitudes")).map((p): Block => ({ t: "p", text: p }))),
    },
    {
      title: "Votre plan des 3 prochains mois",
      blocks: unless(
        "K7",
        str(a, "k7.apte") === "Non" && { t: "box", tone: "warn", text: "Activité physique à suspendre jusqu’à nouvel avis de l’équipe médicale." },
        group("Décision", { t: "list", items: choices(a, "k7.decision").map(cap) }),
        group("Vos objectifs", keyBoxes(str(a, "k7.objectifs"))),
        group("Entraînement", { t: "list", items: lines(str(a, "k7.entrainement")) }),
        group("Nutrition", { t: "list", items: lines(str(a, "k7.nutrition")) }),
        group("Consignes et points de vigilance", { t: "list", items: lines(str(a, "k7.consignes")) }),
      ),
    },
    {
      title: "Prochain checking",
      blocks: blocks(str(a, "k1.prochain") && { t: "data", items: [{ label: "Rendez-vous conseillé", value: formatDate(str(a, "k1.prochain")) }] }),
    },
  ].filter((s) => s.blocks.length);
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function buildReport(input: ReportInput): Report {
  const { kind, answers: a, ctx } = input;
  const date = formatDate(ctx.date);
  const closing = ["Je reste disponible pour toute question.", "Bien à vous,"];
  const signatures = ["Dr. Aroua", "Coach Alioune", "Peak Athletic Force — Salle Médico-Sportive"];

  if (kind === "suivi") {
    const base = input.baseAnswers ?? {};
    const civ = civility(base);
    const last = str(base, "a1.nom") || input.clientName.split(" ").slice(1).join(" ") || input.clientName;
    const mois = str(a, "s1.mois");
    return {
      kind,
      title: `Mon suivi PAF${mois ? ` · ${mois}` : ""}`,
      cover: null,
      runningHead: "PEAK ATHLETIC FORCE  ·  Mon suivi PAF  ·  Point du mois",
      patient: input.clientName,
      date,
      greeting: [
        `Bonjour ${civ ? `${civ} ${last}` : input.clientName},`,
        `Voici votre point de suivi${mois ? ` ${mois}` : ""} du ${date}${str(a, "s1.semaine") ? `, semaine ${str(a, "s1.semaine")} de votre programme` : ""}. Vous y retrouvez vos chiffres, votre évolution depuis le départ et vos consignes pour les 4 prochaines semaines.`,
        ...(str(a, "s1.contexte") ? [`Contexte du mois : ${lower(str(a, "s1.contexte"))}.`] : []),
      ],
      sections: suiviSections(a, ctx, input.history),
      closing,
      signatures,
      author: input.author,
    };
  }

  if (kind === "checking") {
    const base = input.baseAnswers ?? {};
    const civ = civility({ "a1.sexe": str(a, "k1.sexe"), ...base });
    const last = str(base, "a1.nom") || input.clientName.split(" ").slice(1).join(" ") || input.clientName;
    const numero = str(a, "k1.numero");
    return {
      kind,
      title: `Checking trimestriel${numero ? ` n° ${numero}` : ""}`,
      cover: null,
      runningHead: "PEAK ATHLETIC FORCE  ·  Salle Médico-Sportive  ·  Checking trimestriel",
      patient: input.clientName,
      date,
      greeting: [
        `Bonjour ${civ ? `${civ} ${last}` : input.clientName},`,
        `Voici le compte rendu de votre checking du ${date}. Tous les 3 mois, nous faisons le point ensemble : vos résultats, ce qui a changé et le plan des 3 prochains mois.`,
        ...(str(a, "k1.contexte") ? [`Contexte : ${lower(str(a, "k1.contexte"))}.`] : []),
      ],
      sections: checkingSections(a, ctx, input.history),
      closing,
      signatures,
      author: input.author,
    };
  }

  const civ = civility(a);
  const first = str(a, "a1.prenom");
  const last = str(a, "a1.nom");
  const fullName = [first, last].filter(Boolean).join(" ") || input.clientName;
  const age = compute("age", a, ctx);
  const taille = num(a, "c2.taille");
  const poids = str(a, "c2.poids");
  const stats = [age?.text, taille ? height(taille) : "", poids && withUnit(poids, "kg")].filter(Boolean).join("  ·  ");

  const sources = [
    BIO_ROWS.some((r) => cell(a, "d1.bio", r.key, "resultat")) && "de votre bilan biologique",
    ...IMAGING_ROWS.filter((r) => cell(a, "d2.imagerie", r.key, "conclusion")).map((r) => `de votre ${lower(r.label.split(" · ")[0])}`),
  ].filter(Boolean) as string[];

  const skip = (key: string) => sectionState(a, key) === "skipped";
  const sections: ReportSection[] = [
    resume(a, ctx),
    ...(skip("B") ? [] : [contexte(a, ctx)]),
    ...(skip("D") ? [] : [biologie(a, ctx)]),
    ...(skip("C") ? [] : [corporel(a, ctx), cardio(a, ctx), fonctionnel(a)]),
    ...(skip("E") ? [] : [interpretation(a)]),
    ...(skip("F") ? [] : [plan(a), ...prochaine(a)]),
  ].filter((s) => s.blocks.length);

  return {
    kind,
    title: `Rapport post-consultation · ${fullName}`,
    cover: {
      eyebrow: "Salle Médico-Sportive",
      title: "RAPPORT POST-CONSULTATION",
      subtitle: "Consultation Médicale, Corporelle & Fonctionnelle",
      name: civ ? `${civ} ${fullName}` : fullName,
      stats,
      team: TEAM,
    },
    runningHead: "PEAK ATHLETIC FORCE  ·  Salle Médico-Sportive  ·  Consultation Médicale & Morphologique",
    patient: fullName,
    date,
    greeting: [
      `Bonjour ${civ && last ? `${civ} ${last}` : first || fullName},`,
      "Merci encore pour votre présence lors de notre consultation et pour la confiance que vous nous accordez.",
      `Comme convenu, voici votre rapport complet et personnalisé suite à notre consultation médicale et morphologique du ${date} chez Peak Athletic Force${
        sources.length ? `, enrichi de l’analyse ${joinFr(sources)}` : ""
      }.`,
    ],
    sections,
    closing,
    signatures,
    author: input.author,
  };
}
