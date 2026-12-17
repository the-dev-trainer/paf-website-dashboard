/**
 * Values calculated from the answers (no server code here: the form shows
 * them live and the compte rendu reuses them).
 */
import { QUESTIONNAIRES, type Answers, type DossierKind, type QuestionnaireScore } from "./schema";

export type Tone = "ok" | "warn" | "urgent";
export type Computed = { text: string; tone?: Tone; value?: number };

/** What the form needs to know besides its own answers. */
export type ComputeContext = {
  kind: DossierKind;
  /** Consultation date, `YYYY-MM-DD`. */
  date: string;
  /** From the client's dossier médical (M0), for a monthly point or a checking. */
  base?: { naissance?: string; sexe?: string; taille?: number };
  /** Indicators of the previous point (or of M0), for a monthly point or a checking. */
  previous?: Indicators | null;
};

/* ------------------------------------------------------------------ */
/* Reading answers                                                     */
/* ------------------------------------------------------------------ */

export const str = (a: Answers, key: string): string => {
  const v = a[key];
  return typeof v === "string" ? v.trim() : "";
};
export const list = (a: Answers, key: string): string[] => {
  const v = a[key];
  return Array.isArray(v) ? v : [];
};
/** "72,5" or "72.5" -> 72.5; anything else -> null. */
export function num(a: Answers, key: string): number | null {
  const m = str(a, key).replace(",", ".").match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

export const fmt = (n: number, digits = 1) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);

/** Field keys that hold the same measure in each form ("": not asked). */
const KEYS = {
  dossier: {
    poids: "c2.poids",
    taille: "c2.taille",
    ventre: "c2.ventre",
    hanches: "c2.hanches",
    mg: "c2.mg_pct",
    fc: "c1.fc",
    p0: "c4.p0",
    p1: "c4.p1",
    p2: "c4.p2",
    planche: "c4.tests.planche.resultat",
    energie: "b7.echelles.energie.valeur",
    fss: "b7.fss",
    isi: "b7.isi",
    pss: "b7.pss",
  },
  suivi: {
    poids: "s2.poids",
    taille: "",
    ventre: "s2.ventre",
    hanches: "s2.hanches",
    mg: "s2.mg_pct",
    fc: "s2.fc",
    p0: "s3.p0",
    p1: "s3.p1",
    p2: "s3.p2",
    planche: "s3.planche",
    energie: "s4.energie",
    fss: "s4.fss",
    isi: "s4.isi",
    pss: "s4.pss",
  },
  checking: {
    poids: "k3.poids",
    taille: "k3.taille",
    ventre: "k3.ventre",
    hanches: "k3.hanches",
    mg: "k3.mg_pct",
    fc: "k3.fc",
    p0: "k4.p0",
    p1: "k4.p1",
    p2: "k4.p2",
    planche: "k4.planche",
    energie: "k5.energie",
    fss: "",
    isi: "",
    pss: "",
  },
} as const;

const IDENTITY = {
  dossier: { sexe: "a1.sexe", naissance: "a1.naissance" },
  suivi: { sexe: "", naissance: "" },
  checking: { sexe: "k1.sexe", naissance: "k1.naissance" },
} as const;

/** The form's own answer first, then the client's dossier médical. */
const sexOf = (a: Answers, ctx: ComputeContext) => str(a, IDENTITY[ctx.kind].sexe) || (ctx.base?.sexe ?? "");
const birthOf = (a: Answers, ctx: ComputeContext) => str(a, IDENTITY[ctx.kind].naissance) || (ctx.base?.naissance ?? "");
const tailleOf = (a: Answers, ctx: ComputeContext) => num(a, KEYS[ctx.kind].taille) ?? ctx.base?.taille ?? null;

export function ageAt(birth: string, on: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || !/^\d{4}-\d{2}-\d{2}/.test(on)) return null;
  const [by, bm, bd] = birth.split("-").map(Number);
  const [y, m, d] = on.slice(0, 10).split("-").map(Number);
  const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  return age >= 0 && age < 130 ? age : null;
}

/* ------------------------------------------------------------------ */
/* Scores                                                              */
/* ------------------------------------------------------------------ */

export type QuestionnaireResult = { score: number; answered: number; total: number; text: string; tone: Tone };

export function scoreQuestionnaire(a: Answers, key: string, kind: QuestionnaireScore): QuestionnaireResult | null {
  const q = QUESTIONNAIRES[kind];
  const values: number[] = [];
  q.items.forEach((_, i) => {
    const v = num(a, `${key}.${i + 1}`);
    if (v === null) return;
    values.push((q.reversed as readonly number[]).includes(i + 1) ? q.max - v : v);
  });
  if (!values.length) return null;
  const total = q.items.length;
  const partial = values.length < total ? ` (${values.length}/${total} items)` : "";
  if (kind === "fss") {
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const significant = mean >= 4;
    return {
      score: Math.round(mean * 10) / 10,
      answered: values.length,
      total,
      tone: significant ? "warn" : "ok",
      text: `${fmt(mean)} / 7 · ${significant ? "fatigue significative" : "pas de fatigue significative"}${partial}`,
    };
  }
  const sum = values.reduce((s, v) => s + v, 0);
  if (kind === "isi") {
    const [label, tone]: [string, Tone] =
      sum <= 7 ? ["pas d’insomnie", "ok"] : sum <= 14 ? ["insomnie légère", "warn"] : sum <= 21 ? ["insomnie modérée", "urgent"] : ["insomnie sévère", "urgent"];
    return { score: sum, answered: values.length, total, tone, text: `${sum} / 28 · ${label}${partial}` };
  }
  const [label, tone]: [string, Tone] = sum <= 13 ? ["stress faible", "ok"] : sum <= 26 ? ["stress modéré", "warn"] : ["stress élevé", "urgent"];
  return { score: sum, answered: values.length, total, tone, text: `${sum} / 40 · ${label}${partial}` };
}

/* ------------------------------------------------------------------ */
/* Indicators followed month after month                               */
/* ------------------------------------------------------------------ */

export type Indicators = {
  poids: number | null;
  mg: number | null;
  ventre: number | null;
  whtr: number | null;
  ird: number | null;
  fc: number | null;
  planche: number | null;
  energie: number | null;
  fss: number | null;
};

export const INDICATOR_LABELS: { key: keyof Indicators; label: string; unit: string; digits: number; lowerIsBetter: boolean }[] = [
  { key: "poids", label: "Poids", unit: "kg", digits: 1, lowerIsBetter: true },
  { key: "mg", label: "Masse grasse", unit: "%", digits: 1, lowerIsBetter: true },
  { key: "ventre", label: "Tour de taille · zone suivie", unit: "cm", digits: 1, lowerIsBetter: true },
  { key: "whtr", label: "WHtR · Waist-to-Height Ratio", unit: "", digits: 2, lowerIsBetter: true },
  { key: "ird", label: "Endurance (IRD)", unit: "", digits: 1, lowerIsBetter: true },
  { key: "fc", label: "FC de repos", unit: "bpm", digits: 0, lowerIsBetter: true },
  { key: "planche", label: "Sangle · planche", unit: "s", digits: 0, lowerIsBetter: false },
  { key: "energie", label: "Énergie", unit: "/10", digits: 0, lowerIsBetter: false },
  { key: "fss", label: "Fatigue (FSS)", unit: "/7", digits: 1, lowerIsBetter: true },
];

function irdOf(a: Answers, kind: DossierKind) {
  const k = KEYS[kind];
  const [p0, p1, p2] = [num(a, k.p0), num(a, k.p1), num(a, k.p2)];
  return p0 !== null && p1 !== null && p2 !== null ? (p0 + p1 + p2 - 200) / 10 : null;
}

export function indicators(a: Answers, ctx: ComputeContext): Indicators {
  const k = KEYS[ctx.kind];
  const ventre = num(a, k.ventre);
  const taille = tailleOf(a, ctx);
  return {
    poids: num(a, k.poids),
    mg: num(a, k.mg),
    ventre,
    whtr: ventre && taille ? ventre / taille : null,
    ird: irdOf(a, ctx.kind),
    fc: num(a, k.fc),
    planche: num(a, k.planche),
    energie: num(a, k.energie),
    fss: scoreQuestionnaire(a, k.fss, "fss")?.score ?? null,
  };
}

export type PlafondReading = { status: "En bonne voie" | "Le corps change" | "Plafonnée : on ajuste"; text: string; tone: Tone };

/** Algorithme de plafond: steps 2 and 3. Null until both weights are known. */
export function plafond(current: Indicators, previous: Indicators | null | undefined): PlafondReading | null {
  if (!previous || current.poids === null || previous.poids === null) return null;
  const change = ((current.poids - previous.poids) / previous.poids) * 100;
  if (change <= -1)
    return { status: "En bonne voie", tone: "ok", text: `Le poids a baissé de ${fmt(-change)} % : on poursuit le protocole.` };
  const waistDown = current.ventre !== null && previous.ventre !== null && current.ventre < previous.ventre;
  const fatDown = current.mg !== null && previous.mg !== null && current.mg < previous.mg;
  if (waistDown || fatDown)
    return {
      status: "Le corps change",
      tone: "ok",
      text: `Le poids a peu bougé (${change > 0 ? "+" : ""}${fmt(change)} %), mais ${
        waistDown && fatDown ? "le tour de taille et la masse grasse baissent" : waistDown ? "le tour de taille baisse" : "la masse grasse baisse"
      } : recomposition corporelle en cours.`,
    };
  return {
    status: "Plafonnée : on ajuste",
    tone: "warn",
    text: `Ni le poids (${change > 0 ? "+" : ""}${fmt(change)} %) ni les mensurations ne baissent : analyser les causes puis décider.`,
  };
}

/* ------------------------------------------------------------------ */
/* Computed fields                                                     */
/* ------------------------------------------------------------------ */

export function imcClass(imc: number): { label: string; tone: Tone } {
  if (imc < 18.5) return { label: "insuffisance pondérale", tone: "warn" };
  if (imc < 25) return { label: "corpulence normale", tone: "ok" };
  if (imc < 30) return { label: "surpoids", tone: "warn" };
  if (imc < 35) return { label: "obésité de grade I", tone: "urgent" };
  if (imc < 40) return { label: "obésité de grade II", tone: "urgent" };
  return { label: "obésité de grade III", tone: "urgent" };
}

export function parseTension(v: string): { sys: number; dia: number } | null {
  const m = v.match(/(\d{2,3})\s*[/\-–]\s*(\d{2,3})/);
  return m ? { sys: Number(m[1]), dia: Number(m[2]) } : null;
}

export function tensionClass(t: { sys: number; dia: number }): { label: string; tone: Tone } {
  if (t.sys >= 140 || t.dia >= 90) return { label: "hypertension à confirmer (automesure 7 jours ou mesure ambulatoire)", tone: "urgent" };
  if (t.sys >= 130 || t.dia >= 85) return { label: "normale haute", tone: "warn" };
  return { label: "normale", tone: "ok" };
}

const FACTORS: Record<string, number> = { "1,2": 1.2, "1,375": 1.375, "1,55": 1.55, "1,725": 1.725 };

function mifflin(a: Answers, ctx: ComputeContext): number | null {
  const k = KEYS[ctx.kind];
  const poids = num(a, k.poids);
  const taille = tailleOf(a, ctx);
  const age = ageAt(birthOf(a, ctx), ctx.date);
  const sexe = sexOf(a, ctx);
  if (poids === null || taille === null || age === null || !sexe) return null;
  return 10 * poids + 6.25 * taille - 5 * age + (sexe === "Homme" ? 5 : -161);
}

/** Every computed field, by its `compute` name. Null when the inputs are missing. */
export function compute(name: string, a: Answers, ctx: ComputeContext): Computed | null {
  const k = KEYS[ctx.kind];
  const age = ageAt(birthOf(a, ctx), ctx.date);
  const sexe = sexOf(a, ctx);
  const isMan = sexe === "Homme";

  switch (name) {
    case "age":
      return age === null ? null : { text: `${age} ans`, value: age };

    case "imc": {
      const poids = num(a, k.poids);
      const taille = tailleOf(a, ctx);
      if (poids === null || !taille) return null;
      const imc = poids / (taille / 100) ** 2;
      const c = imcClass(imc);
      return { text: `${fmt(imc)} kg/m² · ${c.label}`, tone: c.tone, value: imc };
    }

    case "tension": {
      const t1 = parseTension(str(a, ctx.kind === "checking" ? "k3.ta" : "c1.ta"));
      const t2 = parseTension(str(a, "c1.ta2"));
      if (!t1) return null;
      const t = t2 ? { sys: Math.round((t1.sys + t2.sys) / 2), dia: Math.round((t1.dia + t2.dia) / 2) } : t1;
      const c = tensionClass(t);
      return { text: `${t2 ? `Moyenne ${t.sys}/${t.dia} mmHg : ` : ""}${c.label}`, tone: c.tone };
    }

    case "ventre": {
      const ventre = num(a, k.ventre);
      if (ventre === null || !sexe) return null;
      const limit = isMan ? 102 : 88;
      return ventre > limit
        ? { text: `${fmt(ventre)} cm · au-dessus du seuil de risque (${limit} cm)`, tone: "urgent", value: ventre }
        : { text: `${fmt(ventre)} cm · sous le seuil de risque (${limit} cm)`, tone: "ok", value: ventre };
    }

    case "whtr": {
      const ventre = num(a, k.ventre);
      const taille = tailleOf(a, ctx);
      if (ventre === null || !taille) return null;
      const r = ventre / taille;
      if (r < 0.5) return { text: `${fmt(r, 2)} · optimal (< 0,50)`, tone: "ok", value: r };
      if (r <= 0.6) return { text: `${fmt(r, 2)} · risque modéré (0,50–0,60)`, tone: "warn", value: r };
      return { text: `${fmt(r, 2)} · risque élevé (> 0,60)`, tone: "urgent", value: r };
    }

    case "whr": {
      const ventre = num(a, k.ventre);
      const hanches = num(a, k.hanches);
      if (ventre === null || !hanches || !sexe) return null;
      const r = ventre / hanches;
      const limit = isMan ? 0.9 : 0.85;
      return r > limit
        ? { text: `${fmt(r, 2)} · risque élevé (> ${fmt(limit, 2)})`, tone: "urgent", value: r }
        : { text: `${fmt(r, 2)} · sous le seuil de risque (${fmt(limit, 2)})`, tone: "ok", value: r };
    }

    case "fcmax":
      return age === null ? null : { text: `${220 - age} bpm`, value: 220 - age };
    case "zone1":
    case "zone2":
    case "zone3": {
      if (age === null) return null;
      const max = 220 - age;
      const [lo, hi] = { zone1: [0.6, 0.75], zone2: [0.75, 0.8], zone3: [0.8, 0.9] }[name];
      return { text: `${Math.round(max * lo)} – ${Math.round(max * hi)} bpm` };
    }

    case "mb": {
      const mb = mifflin(a, ctx);
      return mb === null ? null : { text: `${Math.round(mb)} kcal/jour`, value: mb };
    }
    case "dt": {
      const mb = mifflin(a, ctx);
      const factor = FACTORS[str(a, "c3.facteur").split(" ")[0]];
      if (mb === null || !factor) return null;
      const dt = mb * factor;
      return { text: `${Math.round(dt)} kcal/jour (× ${fmt(factor, 3)})`, value: dt };
    }

    case "hydratation": {
      const poids = num(a, k.poids);
      if (poids === null) return null;
      return { text: `${fmt(poids * 0.03)} à ${fmt(poids * 0.04)} L/jour` };
    }

    case "ird": {
      const ird = irdOf(a, ctx.kind);
      if (ird === null) return null;
      const [label, tone]: [string, Tone] =
        ird < 0
          ? ["excellent", "ok"]
          : ird <= 5
            ? ["bon", "ok"]
            : ird <= 10
              ? ["moyen", "warn"]
              : ird <= 15
                ? ["mauvaise adaptation", "urgent"]
                : ["très mauvaise adaptation", "urgent"];
      return { text: `${fmt(ird)} · ${label}`, tone, value: ird };
    }

    case "homa": {
      const g = num(a, "d1.homa_gly");
      const i = num(a, "d1.homa_ins");
      if (g === null || i === null) return null;
      const h = (g * i) / 22.5;
      if (h < 2.4) return { text: `${fmt(h, 2)} · normal`, tone: "ok", value: h };
      if (h <= 4) return { text: `${fmt(h, 2)} · insulino-résistance modérée`, tone: "warn", value: h };
      return { text: `${fmt(h, 2)} · insulino-résistance confirmée`, tone: "urgent", value: h };
    }

    case "parq": {
      const answers = [1, 2, 3, 4, 5, 6, 7].map((q) => str(a, `a4.parq.q${q}.r`));
      const yes = answers.filter((v) => v === "Oui").length;
      if (answers.every((v) => !v)) return null;
      if (yes) return { text: `${yes} réponse${yes > 1 ? "s" : ""} OUI : évaluation médicale avant le démarrage`, tone: "warn" };
      if (answers.some((v) => !v)) return { text: "Aucun OUI pour l’instant (questionnaire incomplet)" };
      return { text: "NON à toutes les questions : apte au démarrage progressif", tone: "ok" };
    }

    case "variation": {
      const poids = num(a, k.poids);
      const prev = ctx.previous?.poids;
      if (poids === null || prev === null || prev === undefined) return null;
      const diff = poids - prev;
      const pct = (diff / prev) * 100;
      return {
        text: `${diff > 0 ? "+" : ""}${fmt(diff)} kg (${pct > 0 ? "+" : ""}${fmt(pct)} %) depuis ${fmt(prev)} kg`,
        tone: pct <= -1 ? "ok" : "warn",
        value: pct,
      };
    }

    case "plafond": {
      const r = plafond(indicators(a, ctx), ctx.previous);
      return r ? { text: `${r.status} · ${r.text}`, tone: r.tone } : null;
    }
  }
  return null;
}
