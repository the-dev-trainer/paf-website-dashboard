/**
 * The consultation forms, described as data (no server code here).
 *
 * Three forms; the first two come from the PDFs in public/images/consultations:
 *   - "dossier": Dossier médical PAF, sections A to F (first consultation);
 *   - "suivi":   Mon suivi PAF, the monthly point (consultation "Bilan de suivi"),
 *                with the follow-up measurements, tests and journal of section G;
 *   - "checking": the checking done every 3 months (see checking.ts).
 *
 * Answers are one flat object, key -> string or string[]:
 *   - a field:            `${field.key}`
 *   - its "Autre" text:   `${field.key}.autre`
 *   - a grid cell:        `${field.key}.${row.key}.${column.key}`
 *   - a questionnaire:    `${field.key}.${item number from 1}`
 *   - a section status:   `_status.${section.key}` = "done" | "skipped"
 */

import { CHECKING_SECTIONS, CHECKING_TYPE } from "./checking";

export type DossierKind = "dossier" | "suivi" | "checking";
export type Answers = Record<string, string | string[]>;

export type Column = {
  key: string;
  label: string;
  /** `textarea`: several lines; each line becomes a bullet in the compte rendu. */
  type: "text" | "textarea" | "number" | "check" | "select";
  options?: readonly string[];
};
export type Row = { key: string; label: string; hint?: string; group?: string };

type Common = { key: string; label: string; hint?: string; /** Width out of 4 columns. */ span?: 1 | 2 | 3 | 4 };

export type Field =
  | (Common & { type: "text" | "textarea" | "date" })
  | (Common & { type: "number"; unit?: string })
  | (Common & { type: "choice"; options: readonly string[]; multiple?: boolean; other?: boolean })
  | (Common & { type: "scale"; min: number; max: number })
  /** A value calculated from other answers: see compute.ts. */
  | (Common & { type: "computed"; compute: string })
  | { type: "note"; key: string; label?: string; text: string; tone: "info" | "alert" | "rule"; span?: 4 }
  /** `numbered`: free rows (1, 2, 3…) whose first column is typed in. */
  | (Common & { type: "grid"; columns: Column[]; rows: Row[]; numbered?: boolean })
  | (Common & { type: "questionnaire"; min: number; max: number; items: readonly string[]; reversed?: readonly number[]; score: QuestionnaireScore });

export type QuestionnaireScore = "fss" | "isi" | "pss";

export type Subsection = { key: string; title: string; hint?: string; fields: Field[] };
export type Section = {
  key: string;
  letter: string;
  title: string;
  /** What the section covers, shown in the summary. */
  summary: string;
  subsections: Subsection[];
};

/* ------------------------------------------------------------------ */
/* Shared option lists                                                 */
/* ------------------------------------------------------------------ */

const YES_NO = ["Oui", "Non"] as const;
const ZERO_TEN = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] as const;
export const MONTHS = ["M1", "M2", "M3", "M4", "M5", "M6"] as const;

const free = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ key: `r${i + 1}`, label: String(i + 1) }));

export const QUESTIONNAIRES = {
  fss: {
    label: "FSS · Échelle de sévérité de la fatigue",
    hint: "1 = pas du tout d’accord · 7 = tout à fait d’accord. Score = moyenne des 9 items ; ≥ 4 : fatigue significative.",
    min: 1,
    max: 7,
    items: [
      "Ma motivation est plus faible quand je suis fatiguée.",
      "L’exercice physique me fatigue.",
      "Je suis facilement fatiguée.",
      "La fatigue perturbe mes capacités physiques.",
      "La fatigue me pose souvent des problèmes.",
      "Ma fatigue empêche une activité physique soutenue.",
      "La fatigue perturbe l’exécution de certaines tâches et responsabilités.",
      "La fatigue est l’un de mes trois symptômes les plus invalidants.",
      "La fatigue perturbe mon travail, ma vie familiale ou ma vie sociale.",
    ],
    reversed: [] as number[],
  },
  isi: {
    label: "ISI · Index de sévérité de l’insomnie",
    hint: "0 = aucune · 4 = très sévère. Total /28 : 0–7 pas d’insomnie · 8–14 légère · 15–21 modérée · 22–28 sévère.",
    min: 0,
    max: 4,
    items: [
      "Difficulté à s’endormir",
      "Difficulté à rester endormie",
      "Réveils trop tôt le matin",
      "Insatisfaction vis-à-vis du sommeil actuel",
      "Gêne dans le fonctionnement de la journée",
      "Problèmes de sommeil visibles par les autres",
      "Inquiétude ou détresse liée au sommeil",
    ],
    reversed: [] as number[],
  },
  pss: {
    label: "PSS-10 · Stress perçu au cours du dernier mois",
    hint: "0 = jamais · 4 = très souvent. Les items marqués * sont inversés automatiquement. Total /40 : 0–13 faible · 14–26 modéré · 27–40 élevé.",
    min: 0,
    max: 4,
    items: [
      "Dérangée par un événement inattendu",
      "Incapable de contrôler les choses importantes de votre vie",
      "Nerveuse et stressée",
      "Confiante dans vos capacités à gérer vos problèmes personnels *",
      "Les choses allaient comme vous le vouliez *",
      "Incapable de faire face à tout ce que vous deviez faire",
      "Capable de maîtriser votre énervement *",
      "Vous dominiez la situation *",
      "Irritée parce que les événements échappaient à votre contrôle",
      "Difficultés accumulées au point de ne pouvoir les surmonter",
    ],
    reversed: [4, 5, 7, 8],
  },
} as const;

const questionnaire = (key: string, score: QuestionnaireScore): Field => {
  const q = QUESTIONNAIRES[score];
  return { type: "questionnaire", key, label: q.label, hint: q.hint, min: q.min, max: q.max, items: q.items, reversed: q.reversed, score };
};

/* ------------------------------------------------------------------ */
/* Dossier médical (A to F)                                            */
/* ------------------------------------------------------------------ */

export const PLAINTES_ROWS: Row[] = [
  { key: "fatigue", label: "Fatigue (permanente · à l’effort · matin · soir)", group: "Énergie et général" },
  { key: "poids", label: "Prise ou perte de poids (kg · durée)", group: "Énergie et général" },
  { key: "gonflements", label: "Gonflements (visage · jambes · mains)", group: "Énergie et général" },
  { key: "essoufflement", label: "Essoufflement (effort · repos) · toux · sifflements", group: "Cardio-respiratoire" },
  { key: "palpitations", label: "Palpitations · douleur thoracique · vertiges", group: "Cardio-respiratoire" },
  { key: "ballonnements", label: "Ballonnements · ventre gonflé", group: "Digestif" },
  { key: "reflux", label: "Reflux · brûlures · remontées acides", group: "Digestif" },
  { key: "abdo", label: "Douleurs abdominales · nausées", group: "Digestif" },
  { key: "transit", label: "Transit (constipation · diarrhée · selles/jour)", group: "Digestif" },
  { key: "dos", label: "Dos · lombaires · cervicales", group: "Douleurs et appareil locomoteur" },
  { key: "articulations", label: "Articulations (genou · hanche · épaule · cheville)", group: "Douleurs et appareil locomoteur" },
  { key: "pelvien", label: "Douleurs pelviennes · maux de tête", group: "Douleurs et appareil locomoteur" },
  { key: "sommeil", label: "Difficultés d’endormissement · réveils nocturnes", group: "Sommeil, stress, humeur" },
  { key: "stress", label: "Stress · anxiété · humeur · concentration", group: "Sommeil, stress, humeur" },
  { key: "regles", label: "Règles abondantes · douleurs · syndrome prémenstruel", group: "Gynéco-urinaire" },
  { key: "fuites", label: "Fuites urinaires · pesanteur pelvienne", group: "Gynéco-urinaire" },
  { key: "autre", label: "Autre symptôme (préciser)", group: "Autre" },
];

export const BIO_ROWS: Row[] = [
  { key: "hb", label: "Hémoglobine", group: "Hématologie (NFS)" },
  { key: "vgm", label: "VGM", group: "Hématologie (NFS)" },
  { key: "ccmh", label: "CCMH · TCMH", group: "Hématologie (NFS)" },
  { key: "morpho", label: "Morphologie des globules", group: "Hématologie (NFS)" },
  { key: "leuco", label: "Leucocytes", group: "Hématologie (NFS)" },
  { key: "plaquettes", label: "Plaquettes", group: "Hématologie (NFS)" },
  { key: "crp", label: "VS · CRP", group: "Inflammation · fer" },
  { key: "ferritine", label: "Ferritine", group: "Inflammation · fer" },
  { key: "fer", label: "Fer sérique · CST", group: "Inflammation · fer" },
  { key: "ct", label: "Cholestérol total", group: "Lipides" },
  { key: "ldl", label: "LDL-cholestérol", group: "Lipides" },
  { key: "hdl", label: "HDL-cholestérol", group: "Lipides" },
  { key: "tg", label: "Triglycérides · CT/HDL", group: "Lipides" },
  { key: "glycemie", label: "Glycémie à jeun", group: "Glycémie et insuline" },
  { key: "hba1c", label: "HbA1c", group: "Glycémie et insuline" },
  { key: "insuline", label: "Insuline à jeun", group: "Glycémie et insuline" },
  { key: "transaminases", label: "ASAT · ALAT · GGT", group: "Foie et reins" },
  { key: "creat", label: "Créatinine · DFG (CKD-EPI)", group: "Foie et reins" },
  { key: "urique", label: "Acide urique", group: "Foie et reins" },
  { key: "tsh", label: "TSH · T4 libre · anticorps", group: "Thyroïde et hormones" },
  { key: "cortisol", label: "Cortisol matinal (8 h)", group: "Thyroïde et hormones" },
  { key: "lh", label: "LH · FSH · estradiol · progestérone", group: "Thyroïde et hormones" },
  { key: "testo", label: "Testostérone · AMH", group: "Thyroïde et hormones" },
  { key: "vitd", label: "Vitamine D (25-OH)", group: "Autres" },
  { key: "electro", label: "Électrophorèse des protéines", group: "Autres" },
  { key: "sero", label: "Sérologies · autres (préciser)", group: "Autres" },
];

/** The groups of BIO_ROWS, in order, with a stable key. */
export const BIO_GROUPS = [
  { key: "hemato", label: "Hématologie (NFS)" },
  { key: "inflammation", label: "Inflammation · fer" },
  { key: "lipides", label: "Lipides" },
  { key: "glycemie", label: "Glycémie et insuline" },
  { key: "foie", label: "Foie et reins" },
  { key: "hormones", label: "Thyroïde et hormones" },
  { key: "autres", label: "Autres" },
] as const;

export const IMAGING_ROWS: Row[] = [
  { key: "radio", label: "Radiographie thoracique" },
  { key: "echo", label: "Échographie abdominale · pelvienne" },
  { key: "scanner", label: "Scanner · IRM" },
  { key: "ecg", label: "ECG" },
  { key: "autre", label: "Autre examen (préciser)" },
];

export const DOSSIER_SECTIONS: Section[] = [
  {
    key: "A",
    letter: "A",
    title: "Identification et consentements",
    summary: "État civil, prise en charge, consentements, questionnaire PAR-Q+",
    subsections: [
      {
        key: "a0",
        title: "Modules à activer selon la cliente",
        hint: "Les décisions d’orientation se prennent cas par cas : aucune orientation n’est automatique.",
        fields: [
          {
            type: "choice",
            key: "a.modules",
            label: "Modules",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Hernie · diastasis",
              "Grossesse · post-partum",
              "SMOP · cycle hormonal",
              "Fibromyalgie",
              "Médicaments et sport",
              "Insuffisance pondérale",
              "Cardiovasculaire",
            ],
          },
        ],
      },
      {
        key: "a1",
        title: "A1 · État civil et coordonnées",
        fields: [
          { type: "choice", key: "a1.civilite", label: "Civilité (pour le compte rendu)", options: ["Madame", "Mademoiselle", "Monsieur"], span: 4 },
          { type: "text", key: "a1.nom", label: "Nom" },
          { type: "text", key: "a1.prenom", label: "Prénom" },
          { type: "date", key: "a1.naissance", label: "Date de naissance" },
          { type: "computed", key: "a1.age", label: "Âge", compute: "age" },
          { type: "choice", key: "a1.sexe", label: "Sexe", options: ["Femme", "Homme"] },
          { type: "text", key: "a1.telephone", label: "Téléphone" },
          { type: "text", key: "a1.email", label: "E-mail", span: 2 },
          {
            type: "choice",
            key: "a1.groupe",
            label: "Groupe sanguin",
            options: ["A+", "A−", "B+", "B−", "AB+", "AB−", "O+", "O−", "Inconnu"],
            span: 4,
          },
          { type: "text", key: "a1.adresse", label: "Adresse", span: 2 },
          { type: "text", key: "a1.profession", label: "Profession et horaires", span: 2 },
          { type: "text", key: "a1.famille", label: "Situation familiale · enfants", span: 2 },
          { type: "text", key: "a1.medecin", label: "Médecin traitant", span: 2 },
          { type: "text", key: "a1.urgence", label: "Personne à prévenir (nom, lien, téléphone)", span: 2 },
          { type: "date", key: "a1.date_consult", label: "Date de consultation" },
          { type: "choice", key: "a1.lieu", label: "Lieu", options: ["PAF", "Hors PAF"] },
        ],
      },
      {
        key: "a2",
        title: "A2 · Prise en charge",
        fields: [
          { type: "text", key: "a2.medecin", label: "Médecin référent" },
          { type: "text", key: "a2.coach", label: "Coach principal" },
          { type: "text", key: "a2.formule", label: "Formule · forfait", span: 2 },
          { type: "text", key: "a2.seances", label: "Séances : jours et horaires", span: 2 },
          { type: "date", key: "a2.demarrage", label: "Date de démarrage" },
          { type: "choice", key: "a2.nutrition", label: "Nutrition incluse", options: YES_NO },
        ],
      },
      {
        key: "a3",
        title: "A3 · Consentements",
        fields: [
          {
            type: "choice",
            key: "a3.consentements",
            label: "Consentements recueillis",
            multiple: true,
            span: 4,
            options: [
              "Consentement éclairé aux évaluations, tests et mesures",
              "Autorisation des photos de suivi (face, profil, dos)",
              "Autorisation de transmission aux médecins spécialistes cités",
              "Information donnée : prescription sportive médicalisée, limites et signes d’alarme",
            ],
          },
        ],
      },
      {
        key: "a4",
        title: "A4 · Questionnaire PAR-Q+ (aptitude à l’activité physique)",
        hint: "Si OUI à au moins une question : poursuivre l’évaluation médicale avant le démarrage ; l’orientation vers un spécialiste est décidée cas par cas par Dr. Aroua. Si NON à toutes : apte au démarrage progressif.",
        fields: [
          {
            type: "grid",
            key: "a4.parq",
            label: "Questions",
            span: 4,
            columns: [{ key: "r", label: "Réponse", type: "select", options: YES_NO }],
            rows: [
              { key: "q1", label: "1. Un médecin vous a-t-il déjà dit que vous avez un problème cardiaque OU de l’hypertension ?" },
              { key: "q2", label: "2. Ressentez-vous une douleur dans la poitrine au repos, dans vos activités quotidiennes OU à l’effort ?" },
              { key: "q3", label: "3. Perdez-vous l’équilibre à cause de vertiges OU avez-vous perdu connaissance au cours des 12 derniers mois ?" },
              { key: "q4", label: "4. Avez-vous déjà reçu le diagnostic d’une autre maladie chronique (autre que cardiaque ou hypertension) ?" },
              { key: "q5", label: "5. Prenez-vous actuellement des médicaments prescrits pour une maladie chronique ?" },
              {
                key: "q6",
                label: "6. Avez-vous (ou avez-vous eu au cours des 12 derniers mois) un problème d’os, d’articulation ou de tissus mous qui pourrait s’aggraver avec plus d’activité physique ?",
              },
              { key: "q7", label: "7. Un médecin vous a-t-il déjà dit que vous ne devriez faire de l’activité physique que sous supervision médicale ?" },
            ],
          },
          { type: "computed", key: "a4.resultat", label: "Lecture automatique", compute: "parq", span: 4 },
          {
            type: "choice",
            key: "a4.conclusion",
            label: "Conclusion",
            span: 3,
            options: ["Apte au démarrage progressif", "Évaluation médicale complémentaire avant démarrage"],
          },
          { type: "date", key: "a4.date", label: "Date" },
        ],
      },
    ],
  },
  {
    key: "B",
    letter: "B",
    title: "Anamnèse",
    summary: "Motif, plaintes, antécédents, traitements, mode de vie, nutrition, échelles FSS, ISI, PSS-10, EVA",
    subsections: [
      {
        key: "b1",
        title: "B1 · Motif de consultation et objectifs",
        fields: [
          { type: "textarea", key: "b1.motif", label: "Motif de consultation (dans les mots de la cliente)", span: 4 },
          {
            type: "choice",
            key: "b1.objectifs",
            label: "Objectifs",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Perte de poids",
              "Prise de masse",
              "Remise en forme",
              "Confort digestif",
              "Énergie · fatigue",
              "Projet de grossesse",
              "Rééducation abdominale",
              "Douleur · mobilité",
              "Performance",
            ],
          },
          { type: "number", key: "b1.poids_souhaite", label: "Poids souhaité", unit: "kg" },
          { type: "text", key: "b1.echeance", label: "Échéance · événement" },
          { type: "textarea", key: "b1.programmes", label: "Programmes déjà suivis · ce qu’elle en retient", span: 2 },
        ],
      },
      {
        key: "b2",
        title: "B2 · Plaintes détaillées (revue par appareil)",
        hint: "Cochez « Présent » puis complétez la durée, l’intensité et les facteurs déclenchants.",
        fields: [
          {
            type: "grid",
            key: "b2.plaintes",
            label: "Symptômes",
            span: 4,
            columns: [
              { key: "present", label: "Présent", type: "check" },
              { key: "depuis", label: "Depuis", type: "text" },
              { key: "intensite", label: "Intensité /10", type: "select", options: ZERO_TEN },
              { key: "remarques", label: "Facteurs déclenchants · remarques", type: "text" },
            ],
            rows: PLAINTES_ROWS,
          },
        ],
      },
      {
        key: "b3",
        title: "B3 · Antécédents",
        fields: [
          {
            type: "choice",
            key: "b3.medicaux",
            label: "Médicaux",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Diabète",
              "Hypertension",
              "Cholestérol",
              "Thyroïde",
              "SOPK · SMOP",
              "Endométriose",
              "Anémie",
              "Asthme",
              "Reflux",
              "Côlon irritable",
              "Stéatose hépatique",
              "Maladie rénale",
              "Maladie cardiaque",
              "Cancer",
              "Fibromyalgie",
            ],
          },
          { type: "text", key: "b3.medicaux_dates", label: "Précisions et dates des antécédents médicaux", span: 4 },
          { type: "textarea", key: "b3.chirurgicaux", label: "Chirurgicaux et hospitalisations (nature, année)", span: 4 },
          { type: "note", key: "b3.gyneco_titre", label: "Gynéco-obstétricaux (femme)", text: "À compléter pour une cliente.", tone: "info", span: 4 },
          { type: "text", key: "b3.gestes", label: "Gestes · pares" },
          { type: "text", key: "b3.cesariennes", label: "Césariennes (années)" },
          { type: "choice", key: "b3.diabete_gesta", label: "Diabète gestationnel", options: YES_NO },
          { type: "choice", key: "b3.hta_gravidique", label: "HTA gravidique", options: YES_NO },
          { type: "text", key: "b3.poids_naissance", label: "Poids de naissance des enfants", span: 2 },
          { type: "text", key: "b3.contraception", label: "Contraception (type · arrêt)", span: 2 },
          { type: "text", key: "b3.cycle", label: "Cycle (durée · règles en jours)" },
          { type: "choice", key: "b3.regulier", label: "Cycle régulier", options: YES_NO },
          { type: "text", key: "b3.menopause", label: "Ménopause · allaitement", span: 2 },
          { type: "text", key: "b3.projet_grossesse", label: "Projet de grossesse (depuis quand · démarches)", span: 2 },
          { type: "choice", key: "b3.grossesse", label: "Grossesse en cours", options: YES_NO },
          { type: "number", key: "b3.terme", label: "Terme", unit: "SA" },
          {
            type: "grid",
            key: "b3.familiaux",
            label: "Antécédents familiaux",
            span: 4,
            columns: [
              { key: "diabete", label: "Diabète", type: "check" },
              { key: "hta", label: "HTA", type: "check" },
              { key: "cardio", label: "Cardio", type: "check" },
              { key: "cancer", label: "Cancer", type: "check" },
              { key: "thyroide", label: "Thyroïde", type: "check" },
              { key: "autre", label: "Autre · âge · cause du décès", type: "text" },
            ],
            rows: [
              { key: "mere", label: "Mère" },
              { key: "pere", label: "Père" },
              { key: "fratrie", label: "Frères · sœurs" },
              { key: "autre", label: "Autre (préciser)" },
            ],
          },
        ],
      },
      {
        key: "b4",
        title: "B4 · Traitements, allergies, habitudes",
        fields: [
          {
            type: "grid",
            key: "b4.traitements",
            label: "Traitements et compléments",
            span: 4,
            numbered: true,
            columns: [
              { key: "nom", label: "Traitement ou complément", type: "text" },
              { key: "dose", label: "Molécule · dose", type: "text" },
              { key: "depuis", label: "Depuis", type: "text" },
              { key: "impact", label: "Impact sur le sport · remarque", type: "text" },
            ],
            rows: free(4),
          },
          {
            type: "choice",
            key: "b4.allergies",
            label: "Allergies et intolérances",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Aucune connue",
              "Arachides",
              "Fruits à coque",
              "Œufs",
              "Lait de vache",
              "Lactose",
              "Gluten",
              "Poisson",
              "Crustacés",
              "Soja",
              "Sésame",
            ],
          },
          { type: "text", key: "b4.reaction", label: "Réaction observée · gravité · confirmée par un médecin ?", span: 2 },
          { type: "text", key: "b4.exclus", label: "Aliments non aimés ou exclus", span: 2 },
          { type: "text", key: "b4.tabac", label: "Tabac" },
          { type: "text", key: "b4.alcool", label: "Alcool" },
          { type: "text", key: "b4.cafe", label: "Café (fréquence)" },
          { type: "text", key: "b4.the", label: "Thé (fréquence)" },
          { type: "text", key: "b4.sucrees", label: "Boissons sucrées · jus", span: 2 },
          { type: "text", key: "b4.autre_conso", label: "Autre (THC…)", span: 2 },
        ],
      },
      {
        key: "b5",
        title: "B5 · Mode de vie",
        fields: [
          { type: "number", key: "b5.assis", label: "Heures assises par jour", unit: "h" },
          { type: "text", key: "b5.activite", label: "Activité physique (type · fréquence · durée)", span: 2 },
          { type: "text", key: "b5.marche", label: "Marche (min/jour · pas)" },
          { type: "text", key: "b5.sommeil", label: "Sommeil (heures · coucher · réveils)", span: 2 },
          { type: "scale", key: "b5.stress", label: "Stress perçu /10", min: 0, max: 10, span: 2 },
          { type: "number", key: "b5.eau", label: "Eau bue", unit: "L/jour" },
          { type: "text", key: "b5.jeune", label: "Jeûne · Ramadan" },
          { type: "text", key: "b5.repas_qui", label: "Qui prépare les repas" },
          { type: "text", key: "b5.repas_ou", label: "Repas pris où (travail · maison · extérieur)" },
          { type: "text", key: "b5.budget", label: "Budget · temps · matériel", span: 2 },
        ],
      },
      {
        key: "b6",
        title: "B6 · Nutrition : journée type et lecture",
        fields: [
          {
            type: "grid",
            key: "b6.journee",
            label: "Journée type",
            span: 4,
            columns: [
              { key: "mange", label: "Ce qui est mangé et bu · quantités", type: "text" },
              { key: "lecture", label: "Lecture du médecin", type: "text" },
            ],
            rows: [
              { key: "reveil", label: "Réveil" },
              { key: "petitdej", label: "Petit-déjeuner" },
              { key: "collation_matin", label: "Collation matin" },
              { key: "dejeuner", label: "Déjeuner" },
              { key: "collation_aprem", label: "Collation après-midi" },
              { key: "diner", label: "Dîner" },
              { key: "soiree", label: "Soirée" },
              { key: "grignotage", label: "Grignotage · envies" },
            ],
          },
          {
            type: "choice",
            key: "b6.points",
            label: "Points relevés",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Repas sautés",
              "Mange vite · écran",
              "Dernier repas < 3 h du coucher",
              "Envies de sucre",
              "Huile de palme en excès",
              "Cubes bouillon (Maggi)",
              "Légumes surcuits",
              "Portions de riz trop grandes",
              "Fritures",
              "Charcuterie",
              "Jus · boissons sucrées",
            ],
          },
          { type: "textarea", key: "b6.lecture", label: "Lecture nutritionnelle (points forts · points à corriger)", span: 4 },
          {
            type: "note",
            key: "b6.regle",
            label: "Règle d’or",
            tone: "rule",
            text: "Manger dès que la faim apparaît. Ne jamais sauter de repas. Une consultation nutritionnelle PAF est recommandée pour structurer l’alimentation.",
          },
        ],
      },
      {
        key: "b7",
        title: "B7 · Échelles validées (à M0, suivies à M3 et M6)",
        hint: "Les scores sont calculés automatiquement.",
        fields: [questionnaire("b7.fss", "fss"), questionnaire("b7.isi", "isi"), questionnaire("b7.pss", "pss")],
      },
      {
        key: "b7e",
        title: "Énergie, douleur et digestion",
        hint: "0 = aucun · 10 = maximal ; pour l’énergie : 10 = excellente.",
        fields: [
          {
            type: "grid",
            key: "b7.echelles",
            label: "Échelles",
            span: 4,
            columns: [
              { key: "valeur", label: "Valeur /10", type: "select", options: ZERO_TEN },
              { key: "zone", label: "Zone · précision", type: "text" },
            ],
            rows: [
              { key: "energie", label: "Énergie générale" },
              { key: "eva1", label: "Douleur (EVA) · zone 1" },
              { key: "eva2", label: "Douleur (EVA) · zone 2" },
              { key: "ballonnements", label: "Ballonnements" },
              { key: "reflux", label: "Reflux · brûlures" },
              { key: "abdo", label: "Douleurs abdominales" },
            ],
          },
          { type: "scale", key: "b7.bristol", label: "Transit (échelle de Bristol 1 à 7)", min: 1, max: 7, span: 4 },
        ],
      },
      {
        key: "b8",
        title: "B8 · Rubrique spécifique à la cliente",
        fields: [
          {
            type: "textarea",
            key: "b8.specifique",
            label: "À ajouter selon le cas (hernie · diastasis · grossesse · SMOP · médicaments · autre)",
            span: 4,
          },
        ],
      },
      {
        key: "b9",
        title: "Pour le compte rendu",
        hint: "Votre commentaire, écrit pour la cliente. Un paragraphe par encadré, une ligne par point de liste.",
        fields: [
          { type: "textarea", key: "b9.contexte_alertes", label: "Points d’attention du contexte médical (encadrés ⚠)", span: 4 },
          { type: "textarea", key: "b9.familiaux_alerte", label: "Commentaire sur les antécédents familiaux (encadré ⚠)", span: 4 },
          { type: "textarea", key: "b9.mode_vie", label: "Mode de vie et activité physique : points à ajouter (une ligne par point)", span: 4 },
          { type: "textarea", key: "b9.alimentation_alertes", label: "Habitudes alimentaires à corriger (encadrés ⚠)", span: 4 },
          { type: "textarea", key: "b9.hydratation", label: "Conseils d’hydratation (une ligne par conseil)", span: 4 },
        ],
      },
    ],
  },
  {
    key: "C",
    letter: "C",
    title: "Examen clinique et tests PAF",
    summary: "Constantes, anthropométrie, composition corporelle, indices, tests fonctionnels, posture, abdomen et pelvis",
    subsections: [
      {
        key: "c1",
        title: "C1 · Constantes",
        hint: "Tension : < 130/85 normale · 130–139 / 85–89 normale haute · ≥ 140/90 hypertension à confirmer. Brassard large si bras > 32 cm. SpO₂ normale ≥ 95 %.",
        fields: [
          { type: "text", key: "c1.ta", label: "Tension artérielle (mmHg)", hint: "ex. 125/80" },
          { type: "number", key: "c1.brassard", label: "Brassard (tour de bras)", unit: "cm" },
          { type: "choice", key: "c1.position", label: "Position", options: ["Assise", "Couchée", "Debout"] },
          { type: "number", key: "c1.fc", label: "FC de repos", unit: "bpm" },
          { type: "number", key: "c1.spo2", label: "SpO₂", unit: "%" },
          { type: "number", key: "c1.temp", label: "Température", unit: "°C" },
          { type: "text", key: "c1.ta2", label: "2ᵉ mesure de tension" },
          { type: "text", key: "c1.glycemie", label: "Glycémie capillaire (si faite)" },
          { type: "computed", key: "c1.lecture", label: "Lecture de la tension", compute: "tension", span: 2 },
          { type: "text", key: "c1.observations", label: "Observations", span: 2 },
        ],
      },
      {
        key: "c2",
        title: "C2 · Anthropométrie et composition corporelle",
        fields: [
          { type: "number", key: "c2.poids", label: "Poids", unit: "kg" },
          { type: "number", key: "c2.taille", label: "Taille", unit: "cm" },
          { type: "computed", key: "c2.imc", label: "IMC (kg/m²)", compute: "imc", span: 2 },
          { type: "number", key: "c2.cou", label: "Tour de cou", unit: "cm" },
          { type: "number", key: "c2.poitrine", label: "Tour de poitrine", unit: "cm" },
          { type: "number", key: "c2.ventre", label: "Tour de ventre (taille)", unit: "cm" },
          { type: "number", key: "c2.zone", label: "Niveau de la zone concernée (hernie…)", unit: "cm" },
          { type: "number", key: "c2.basventre", label: "Bas-ventre", unit: "cm" },
          { type: "number", key: "c2.hanches", label: "Hanches", unit: "cm" },
          { type: "text", key: "c2.cuisse", label: "Cuisse G · D (cm)" },
          { type: "text", key: "c2.bras_relache", label: "Bras G · D relâché (cm)" },
          { type: "text", key: "c2.bras_contracte", label: "Bras G · D contracté (cm)" },
          { type: "text", key: "c2.mollets", label: "Mollets G · D · plis (pince)" },
          { type: "number", key: "c2.mg_pct", label: "Masse grasse", unit: "%" },
          { type: "number", key: "c2.mg_kg", label: "Masse grasse", unit: "kg" },
          { type: "number", key: "c2.mm_kg", label: "Masse maigre", unit: "kg" },
          { type: "number", key: "c2.eau_pct", label: "Eau", unit: "%" },
          { type: "number", key: "c2.visceral", label: "Graisse viscérale (indice)" },
          { type: "text", key: "c2.methode", label: "Méthode (impédancemétrie, pince…)" },
          { type: "computed", key: "c2.ventre_risque", label: "Tour de ventre", compute: "ventre", span: 2 },
          { type: "computed", key: "c2.whtr", label: "WHtR · Waist-to-Height Ratio", compute: "whtr", span: 2 },
          { type: "computed", key: "c2.whr", label: "WHR · Waist-to-Hip Ratio", compute: "whr", span: 2 },
          { type: "text", key: "c2.mg_lecture", label: "Masse grasse : lecture selon l’âge et le sexe", span: 2 },
        ],
      },
      {
        key: "c3",
        title: "C3 · Données cardiaques, métabolisme et hydratation",
        hint: "Mifflin-St Jeor : femme = 10 × poids + 6,25 × taille − 5 × âge − 161 ; homme = … + 5. Grossesse : FC < 140 bpm pendant tous les efforts, IRD non interprétable.",
        fields: [
          { type: "computed", key: "c3.fcmax", label: "FC max = 220 − âge", compute: "fcmax" },
          { type: "computed", key: "c3.zone1", label: "Zone 60–75 % (perte de graisse)", compute: "zone1" },
          { type: "computed", key: "c3.zone2", label: "Zone 75–80 % (performance)", compute: "zone2" },
          { type: "computed", key: "c3.zone3", label: "Zone 80–90 % (HIT, avancé)", compute: "zone3" },
          { type: "computed", key: "c3.mb", label: "Métabolisme de base (Mifflin-St Jeor)", compute: "mb", span: 2 },
          {
            type: "choice",
            key: "c3.facteur",
            label: "Niveau d’activité (facteur)",
            span: 2,
            options: ["1,2 · sédentaire", "1,375 · légère", "1,55 · modérée", "1,725 · intense"],
          },
          { type: "computed", key: "c3.dt", label: "Dépense totale", compute: "dt", span: 2 },
          { type: "number", key: "c3.apport", label: "Apport cible", unit: "kcal" },
          { type: "number", key: "c3.proteines", label: "Protéines", unit: "g/jour" },
          { type: "computed", key: "c3.hydratation", label: "Hydratation (30 à 40 ml/kg)", compute: "hydratation", span: 2 },
          { type: "text", key: "c3.medicament_fc", label: "Médicament modifiant la FC (Ventoline · Xurta…)", span: 2 },
        ],
      },
      {
        key: "c4",
        title: "C4 · Tests fonctionnels PAF",
        fields: [
          { type: "note", key: "c4.ruffier_titre", label: "Ruffier-Dickson", text: "P0 au repos · P1 après 30 squats · P2 après 1 min de récupération.", tone: "info" },
          { type: "number", key: "c4.p0", label: "P0", unit: "bpm" },
          { type: "number", key: "c4.p1", label: "P1", unit: "bpm" },
          { type: "number", key: "c4.p2", label: "P2", unit: "bpm" },
          { type: "computed", key: "c4.ird", label: "IRD = (P0 + P1 + P2 − 200) ÷ 10", compute: "ird" },
          { type: "note", key: "c4.davies_titre", label: "Davies (chaîne fermée)", text: "3 × 15 s, 45 s de repos : nombre de touches par intervalle.", tone: "info" },
          { type: "number", key: "c4.davies1", label: "Davies · 1ᵉʳ intervalle" },
          { type: "number", key: "c4.davies2", label: "Davies · 2ᵉ intervalle" },
          { type: "number", key: "c4.davies3", label: "Davies · 3ᵉ intervalle" },
          { type: "choice", key: "c4.davies_arret", label: "Davies", options: ["Arrêt avant 15 s"], multiple: true },
          {
            type: "grid",
            key: "c4.tests",
            label: "Autres tests",
            span: 4,
            columns: [
              { key: "resultat", label: "Résultat", type: "text" },
              { key: "qualite", label: "Qualité · forme", type: "text" },
              { key: "interpretation", label: "Interprétation · objectif", type: "text" },
            ],
            rows: [
              { key: "pushup", label: "Push-up", hint: "répétitions continues", group: "Haut du corps et sangle" },
              { key: "planche", label: "Planche (gainage)", hint: "durée tenue (s)", group: "Haut du corps et sangle" },
              { key: "sorensen", label: "Sorensen", hint: "durée tenue, extenseurs du dos (s)", group: "Haut du corps et sangle" },
              { key: "pullup", label: "Pull-up", hint: "répétitions à froid, ou reporté (motif · date)", group: "Haut du corps et sangle" },
              { key: "squat", label: "Squat", hint: "pieds, genoux, profondeur, colonne, bras", group: "Membres inférieurs et mobilité" },
              { key: "ohsquat", label: "Overhead squat", hint: "bras tendus au-dessus de la tête", group: "Membres inférieurs et mobilité" },
              { key: "scapulaire", label: "Mobilité scapulaire", hint: "W · T · Y : correcte ou limitée", group: "Membres inférieurs et mobilité" },
              { key: "cheville", label: "Dorsiflexion de cheville", hint: "test genou-mur, G · D (cm)", group: "Membres inférieurs et mobilité" },
              { key: "hanche", label: "Mobilité de hanche", hint: "rotations · flexion", group: "Membres inférieurs et mobilité" },
              { key: "autre", label: "Autre test (préciser)", group: "Membres inférieurs et mobilité" },
            ],
          },
        ],
      },
      {
        key: "c5",
        title: "C5 · Examen postural",
        fields: [
          {
            type: "choice",
            key: "c5.posture",
            label: "Constats",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Pieds plats",
              "Pieds creux",
              "Genoux en valgus",
              "Genoux en varus",
              "Bassin en antéversion",
              "Bassin en rétroversion",
              "Hyperlordose",
              "Cyphose",
              "Scoliose",
              "Épaules enroulées",
              "Tête en avant",
              "Asymétries",
            ],
          },
          { type: "textarea", key: "c5.observations", label: "Observations posturales", span: 4 },
        ],
      },
      {
        key: "c6",
        title: "C6 · Abdomen, paroi et plancher pelvien",
        hint: "Diastasis supérieur à 2 doigts ou 2 cm : consultation diastasis avec Dr. Aroua en priorité. Hernie douloureuse, non réductible ou avec vomissements : urgence.",
        fields: [
          { type: "text", key: "c6.inspection", label: "Inspection · cicatrices (césarienne · laparotomie)", span: 2 },
          { type: "choice", key: "c6.bombement", label: "Bombement à l’effort", options: YES_NO },
          { type: "choice", key: "c6.respiration", label: "Respiration", options: ["Diaphragmatique", "Thoracique"] },
          {
            type: "grid",
            key: "c6.diastasis",
            label: "Diastasis des grands droits (doigts · cm)",
            span: 4,
            columns: [
              { key: "dessus", label: "Au-dessus de l’ombilic", type: "text" },
              { key: "niveau", label: "Au niveau de l’ombilic", type: "text" },
              { key: "sous", label: "Sous l’ombilic", type: "text" },
            ],
            rows: [
              { key: "repos", label: "Largeur au repos" },
              { key: "tete", label: "Largeur tête levée" },
              { key: "profondeur", label: "Profondeur · tension de la ligne blanche" },
            ],
          },
          { type: "text", key: "c6.hernie_siege", label: "Hernie : siège (ombilicale · ligne blanche haute · inguinale · autre)", span: 2 },
          { type: "choice", key: "c6.reductible", label: "Réductible", options: YES_NO },
          { type: "number", key: "c6.hernie_taille", label: "Taille de la hernie", unit: "cm" },
          { type: "scale", key: "c6.hernie_eva", label: "Douleur de la hernie (EVA /10)", min: 0, max: 10, span: 4 },
          { type: "choice", key: "c6.transverse", label: "Contrôle du transverse", options: ["Bon", "Moyen", "Faible"], span: 2 },
          { type: "choice", key: "c6.fuites", label: "Fuites urinaires", options: ["À l’effort", "Par urgence", "Aucune"], multiple: true, span: 2 },
          { type: "textarea", key: "c6.plancher", label: "Plancher pelvien : remarques", span: 4 },
        ],
      },
      {
        key: "c7",
        title: "C7 · Photos de suivi",
        hint: "Les photos restent dans le dossier papier ou le téléphone du cabinet : cochez ici celles qui ont été prises.",
        fields: [
          {
            type: "choice",
            key: "c7.photos",
            label: "Photos prises (face, profil, dos)",
            multiple: true,
            span: 4,
            options: ["Photos initiales (M0)", "À 4 semaines (M1)", "À 8 semaines (M2)", "À 12 semaines (M3)", "À 6 mois (M6)"],
          },
        ],
      },
      {
        key: "c8",
        title: "C8 · Rubrique spécifique à la cliente",
        fields: [{ type: "textarea", key: "c8.specifique", label: "À ajouter selon le cas", span: 4 }],
      },
      {
        key: "c9",
        title: "Pour le compte rendu",
        hint: "Commentaire : texte sous le résultat. Alerte : encadré ⚠ jaune. Objectif : encadré rose. Laissez vide pour garder la lecture automatique.",
        fields: [
          {
            type: "grid",
            key: "c9.commentaires",
            label: "Commentaires par résultat",
            span: 4,
            columns: [
              { key: "commentaire", label: "Commentaire", type: "textarea" },
              { key: "alerte", label: "Alerte ⚠", type: "textarea" },
              { key: "objectif", label: "Objectif · conseil", type: "textarea" },
            ],
            rows: [
              { key: "imc", label: "IMC", group: "Bilan corporel et métabolique" },
              { key: "composition", label: "Composition corporelle", group: "Bilan corporel et métabolique" },
              { key: "indices", label: "Indices (WHtR, WHR)", group: "Bilan corporel et métabolique" },
              { key: "fc", label: "FC de repos et zones", group: "Cardiovasculaire" },
              { key: "ruffier", label: "Ruffier-Dickson", group: "Cardiovasculaire" },
              { key: "posture", label: "Observations posturales", group: "Fonctionnel et musculaire" },
              { key: "davies", label: "Davies", group: "Fonctionnel et musculaire" },
              { key: "planche", label: "Planche (gainage)", group: "Fonctionnel et musculaire" },
              { key: "pushup", label: "Push-up", group: "Fonctionnel et musculaire" },
              { key: "sorensen", label: "Sorensen", group: "Fonctionnel et musculaire" },
              { key: "pullup", label: "Pull-up", group: "Fonctionnel et musculaire" },
              { key: "abdomen", label: "Abdomen et plancher pelvien", group: "Fonctionnel et musculaire" },
            ],
          },
        ],
      },
    ],
  },
  {
    key: "D",
    letter: "D",
    title: "Bilans biologiques et imagerie",
    summary: "Biologie (valeur, norme, statut, interprétation), imagerie et examens",
    subsections: [
      {
        key: "d1",
        title: "D1 · Biologie",
        hint: "Ne remplissez que les paramètres dosés. Statut « À surveiller » : le paramètre ressort en tête du compte rendu.",
        fields: [
          { type: "text", key: "d1.labo", label: "Laboratoire" },
          { type: "date", key: "d1.date", label: "Date du prélèvement" },
          { type: "text", key: "d1.prescripteur", label: "Biologiste · prescripteur" },
          { type: "choice", key: "d1.jeun", label: "À jeun", options: YES_NO },
          {
            type: "grid",
            key: "d1.bio",
            label: "Paramètres",
            span: 4,
            columns: [
              { key: "resultat", label: "Résultat", type: "text" },
              { key: "norme", label: "Norme du labo", type: "text" },
              { key: "statut", label: "Statut", type: "select", options: ["Normal", "À surveiller"] },
              { key: "interpretation", label: "Interprétation · lien avec les symptômes", type: "text" },
              { key: "conduite", label: "Conduite", type: "text" },
            ],
            rows: BIO_ROWS,
          },
          {
            type: "note",
            key: "d1.homa_note",
            label: "HOMA-IR",
            tone: "info",
            text: "HOMA-IR = glycémie (mmol/L) × insuline (µUI/mL) ÷ 22,5. Normal < 2,4 · insulino-résistance modérée 2,4–4,0 · confirmée > 4,0. 1 g/L de glycémie = 5,55 mmol/L.",
          },
          { type: "number", key: "d1.homa_gly", label: "Glycémie à jeun", unit: "mmol/L" },
          { type: "number", key: "d1.homa_ins", label: "Insuline à jeun", unit: "µUI/mL" },
          { type: "computed", key: "d1.homa", label: "HOMA-IR", compute: "homa", span: 2 },
        ],
      },
      {
        key: "d2",
        title: "D2 · Imagerie et examens complémentaires",
        fields: [
          {
            type: "grid",
            key: "d2.imagerie",
            label: "Examens",
            span: 4,
            columns: [
              { key: "date", label: "Date", type: "text" },
              { key: "centre", label: "Centre · médecin", type: "text" },
              { key: "conclusion", label: "Conclusion (une ligne par constat)", type: "textarea" },
              { key: "statut", label: "Statut", type: "select", options: ["Normal", "À surveiller"] },
              { key: "interpretation", label: "Interprétation", type: "textarea" },
            ],
            rows: IMAGING_ROWS,
          },
        ],
      },
      {
        key: "d3",
        title: "D3 · Interprétation clinique des bilans",
        fields: [
          {
            type: "textarea",
            key: "d3.interpretation",
            label: "Synthèse des anomalies · lien avec les symptômes · examens complémentaires à demander",
            span: 4,
          },
        ],
      },
      {
        key: "d4",
        title: "Pour le compte rendu",
        hint: "Pour chaque groupe dosé : un titre court (ex. « Anémie ferriprive confirmée »), l’interprétation médicale (une ligne par point), une alerte ⚠ et un conseil (encadré rose).",
        fields: [
          {
            type: "grid",
            key: "d4.groupes",
            label: "Interprétation par groupe",
            span: 4,
            columns: [
              { key: "titre", label: "Titre", type: "text" },
              { key: "interpretation", label: "Interprétation médicale", type: "textarea" },
              { key: "alerte", label: "Alerte ⚠", type: "textarea" },
              { key: "conseil", label: "Conseil", type: "textarea" },
            ],
            rows: [
              ...BIO_GROUPS.map((g): Row => ({ key: g.key, label: g.label, group: "Biologie" })),
              ...IMAGING_ROWS.map((r): Row => ({ key: r.key, label: r.label, group: "Imagerie et examens" })),
            ],
          },
        ],
      },
    ],
  },
  {
    key: "E",
    letter: "E",
    title: "Synthèse médicale",
    summary: "Liste de problèmes hiérarchisée, interprétation globale, objectifs mesurables, risques",
    subsections: [
      {
        key: "e1",
        title: "E1 · Liste de problèmes hiérarchisée",
        fields: [
          {
            type: "grid",
            key: "e1.problemes",
            label: "Problèmes actifs",
            span: 4,
            numbered: true,
            columns: [
              { key: "probleme", label: "Problème actif", type: "text" },
              { key: "priorite", label: "Priorité", type: "select", options: ["Urgent", "Prioritaire", "À surveiller"] },
              { key: "plan", label: "Plan associé", type: "text" },
              { key: "responsable", label: "Responsable", type: "text" },
            ],
            rows: free(6),
          },
        ],
      },
      {
        key: "e2",
        title: "E2 · Interprétation globale",
        fields: [
          { type: "textarea", key: "e2.interpretation", label: "Facteurs en cause · facteurs aggravants · hypothèses", span: 4 },
          { type: "textarea", key: "e2.atouts", label: "Atouts de la cliente (encadré rose du compte rendu)", span: 4 },
        ],
      },
      {
        key: "e3",
        title: "E3 · Objectifs mesurables",
        fields: [
          {
            type: "grid",
            key: "e3.objectifs",
            label: "Objectifs",
            span: 4,
            numbered: true,
            columns: [
              { key: "objectif", label: "Objectif", type: "text" },
              { key: "depart", label: "Départ", type: "text" },
              { key: "m1", label: "M1", type: "text" },
              { key: "m3", label: "M3", type: "text" },
              { key: "m6", label: "M6", type: "text" },
              { key: "indicateur", label: "Indicateur de réussite", type: "text" },
            ],
            rows: free(6),
          },
        ],
      },
      {
        key: "e4",
        title: "E4 · Niveaux de risque et alertes",
        fields: [
          {
            type: "choice",
            key: "e4.risques",
            label: "Risques identifiés",
            multiple: true,
            other: true,
            span: 4,
            options: ["Cardiométabolique", "Musculo-squelettique", "Obstétrical", "Nutritionnel", "Respiratoire", "Psychologique", "Médicamenteux"],
          },
          { type: "textarea", key: "e4.alertes", label: "Alertes médicales à surveiller", span: 4 },
        ],
      },
    ],
  },
  {
    key: "F",
    letter: "F",
    title: "Plan de prise en charge",
    summary: "Entraînement, modules, nutrition, stress, compléments, orientations, sécurité, prochaine étape",
    subsections: [
      {
        key: "f1",
        title: "F1 · Programme d’entraînement · Coach Alioune",
        fields: [
          { type: "number", key: "f1.seances", label: "Séances par semaine" },
          { type: "text", key: "f1.jours", label: "Jours et horaires" },
          { type: "text", key: "f1.duree", label: "Durée" },
          { type: "text", key: "f1.zone", label: "Zone FC cible (bpm)", hint: "Voir les zones calculées en C3." },
          {
            type: "choice",
            key: "f1.types",
            label: "Contenu",
            multiple: true,
            other: true,
            span: 4,
            options: ["Renforcement du corps entier", "Cardio en zone", "Rééducation abdominale PAF", "Pilates PAF", "Boxe PAF", "Mobilité · étirements", "Marche quotidienne"],
          },
          {
            type: "grid",
            key: "f1.phases",
            label: "Phases",
            span: 4,
            columns: [
              { key: "contenu", label: "Contenu", type: "text" },
              { key: "charge", label: "Charge · intensité", type: "text" },
              { key: "objectifs", label: "Objectifs de la phase", type: "text" },
            ],
            rows: [
              { key: "p1", label: "Phase 1 · semaines 1 à 4" },
              { key: "p2", label: "Phase 2 · semaines 5 à 12" },
              { key: "p3", label: "Phase 3 · mois 4 à 6" },
            ],
          },
          {
            type: "choice",
            key: "f1.contre",
            label: "Exercices contre-indiqués",
            multiple: true,
            other: true,
            span: 4,
            options: ["Crunchs", "Sit-ups", "Planche classique", "Relevés de jambes", "Double leg lower", "Charges lourdes", "Blocage de la respiration", "Impacts · sauts", "Boxe avec contact"],
          },
          {
            type: "textarea",
            key: "f1.adaptations",
            label: "Adaptations : asthme (Ventoline avant l’effort, échauffement) · douleur (jamais au-delà du seuil) · grossesse · médicaments",
            span: 4,
          },
        ],
      },
      {
        key: "f2",
        title: "F2 · Modules spécifiques",
        fields: [
          {
            type: "grid",
            key: "f2.modules",
            label: "Modules",
            span: 4,
            columns: [
              { key: "actif", label: "Actif", type: "check" },
              { key: "notes", label: "Précisions pour la cliente", type: "text" },
            ],
            rows: [
              {
                key: "diastasis",
                label: "Rééducation abdominale · diastasis (« le Coach »)",
                hint: "Respiration dirigée, transverse, gainage hypopressif ; exercices contre-indiqués ci-dessus ; consultation diastasis Dr. Aroua si > 2 doigts ou > 2 cm",
              },
              {
                key: "grossesse",
                label: "Grossesse · post-partum",
                hint: "FC < 140 bpm à tous les efforts ; gainage hypopressif ; Pilates prénatal PAF ; IRD non interprétable ; relaxine dès le 1ᵉʳ trimestre",
              },
              { key: "smop", label: "SMOP · cycle hormonal", hint: "HOMA-IR, bilan hormonal, myo-inositol 2 à 4 g/jour, seed cycling, 4 phases du cycle" },
              {
                key: "fibro",
                label: "Fibromyalgie",
                hint: "Jamais au-delà du seuil de douleur ; prévenir le malaise post-effort ; zone 60–70 % de la FC max ; vitamine D en priorité",
              },
              { key: "ponderale", label: "Insuffisance pondérale", hint: "Prise de masse musculaire uniquement ; corriger le petit-déjeuner pauvre en protéines" },
              {
                key: "medicaments",
                label: "Médicaments à impact sportif",
                hint: "Gabapentine · amitriptyline · célécoxib · Xurta · THC · corticoïdes · metformine : adapter horaires et zones",
              },
              { key: "propre", label: "Module propre à la cliente (préciser)" },
            ],
          },
        ],
      },
      {
        key: "f3",
        title: "F3 · Nutrition",
        fields: [
          { type: "choice", key: "f3.programme", label: "Programme alimentaire personnalisé", options: ["Remis séparément", "Intégré"], span: 2 },
          { type: "choice", key: "f3.objectif", label: "Objectif", options: ["Déficit", "Maintien", "Surplus"], span: 2 },
          { type: "number", key: "f3.apport", label: "Apport", unit: "kcal" },
          { type: "number", key: "f3.proteines", label: "Protéines", unit: "g" },
          { type: "number", key: "f3.eau", label: "Eau", unit: "L" },
          { type: "textarea", key: "f3.regles", label: "Règles essentielles de la cliente", span: 4 },
        ],
      },
      {
        key: "f4",
        title: "F4 · Stress et récupération",
        fields: [
          {
            type: "choice",
            key: "f4.stress",
            label: "Recommandations",
            multiple: true,
            other: true,
            span: 4,
            options: ["Dikr · prière", "Cohérence cardiaque · respiration lente", "Hygiène du sommeil", "Repos actif hebdomadaire", "Psychothérapeute intégratif"],
          },
        ],
      },
      {
        key: "f5",
        title: "F5 · Compléments",
        fields: [
          {
            type: "grid",
            key: "f5.complements",
            label: "Compléments",
            span: 4,
            columns: [
              { key: "prescrit", label: "Prescrit", type: "check" },
              { key: "dose", label: "Dose · durée", type: "text" },
            ],
            rows: [
              { key: "supergreen", label: "Supergreen Delvia", hint: "Soutien digestif, énergie" },
              { key: "superboost", label: "Superboost Delvia", hint: "Énergie, vitalité, performance" },
              { key: "proteine", label: "Super Protéine Delvia", hint: "Végétale, sans lactose : masse, récupération, apport protéique" },
              { key: "magnesium", label: "Magnésium bisglycinate (soir)", hint: "Crampes, stress, sommeil" },
              { key: "omega3", label: "Oméga-3", hint: "Anti-inflammatoire (poisson gras en priorité)" },
              { key: "vitd", label: "Vitamine D3 + K2", hint: "Après dosage de la 25-OH vitamine D" },
              { key: "fer", label: "Fer bisglycinate + vitamine C", hint: "Après ferritine ; une prise le matin, un jour sur deux" },
              { key: "folique", label: "Acide folique", hint: "Projet de grossesse, après validation gynécologique" },
              { key: "probiotiques", label: "Probiotiques · collagène · curcuma + pipérine", hint: "Intestin · tendons · articulations" },
              { key: "inositol", label: "Myo-inositol · zinc + sélénium", hint: "SMOP, cycle, insulino-résistance" },
              { key: "autre", label: "Autre complément (préciser)" },
            ],
          },
        ],
      },
      {
        key: "f6",
        title: "F6 · Orientations vers un spécialiste : cas par cas",
        hint: "Ne cocher que les spécialistes réellement indiqués par la problématique de la cliente. Une lettre de référence est rédigée uniquement pour eux.",
        fields: [
          {
            type: "grid",
            key: "f6.orientations",
            label: "Spécialistes",
            span: 4,
            columns: [
              { key: "indique", label: "Indiqué", type: "check" },
              { key: "motif", label: "Motif", type: "text" },
              { key: "delai", label: "Délai", type: "text" },
              { key: "lettre", label: "Lettre", type: "check" },
            ],
            rows: [
              { key: "cardio", label: "Cardiologue · Dr Alioune Kane" },
              { key: "gyneco", label: "Gynécologue · Dr Soukaina" },
              { key: "ortho", label: "Orthopédiste · Dr Ryan" },
              { key: "chirurgien", label: "Chirurgien partenaire PAF" },
              { key: "fatou", label: "Dr Fatou (préciser la spécialité)" },
              { key: "neuro", label: "Neurologue · neuropsychologue" },
              { key: "psy", label: "Médecin psychothérapeute intégratif" },
              { key: "nutri", label: "Nutritionniste PAF" },
              { key: "autre", label: "Autre spécialiste (préciser)" },
            ],
          },
        ],
      },
      {
        key: "f7",
        title: "F7 · Consignes de sécurité remises à la cliente",
        fields: [
          {
            type: "note",
            key: "f7.alerte",
            label: "Arrêtez l’effort et consultez sans attendre",
            tone: "alert",
            text: "Douleur ou oppression dans la poitrine, malaise, palpitations, essoufflement anormal, sifflements qui ne cèdent pas · pour une hernie : douleur brutale, bosse dure qui ne rentre plus, vomissements · en grossesse : saignement, contractions, perte de liquide.",
          },
          { type: "choice", key: "f7.consignes", label: "Remise", multiple: true, span: 4, options: ["Consignes lues et remises à la cliente"] },
        ],
      },
      {
        key: "f8",
        title: "F8 · Prochaine étape",
        fields: [
          {
            type: "grid",
            key: "f8.etapes",
            label: "Étapes",
            span: 4,
            columns: [
              { key: "quoi", label: "Quoi", type: "text" },
              { key: "fait", label: "Fait", type: "check" },
            ],
            rows: [
              { key: "semaine", label: "Cette semaine" },
              { key: "deux", label: "Sous 2 semaines" },
              { key: "mois", label: "Sous 1 mois" },
              { key: "planifier", label: "À planifier" },
              { key: "suivi", label: "M1 à M6", hint: "Point mensuel avec Dr. Aroua : mesures, tests, remarques" },
            ],
          },
        ],
      },
      {
        key: "f9",
        title: "Pour le compte rendu : plan d’action, points clés et prochaine étape",
        hint: "Écrit pour la cliente. Une ligne par point de liste ; un paragraphe par encadré.",
        fields: [
          {
            type: "grid",
            key: "f9.priorites",
            label: "Priorités (Priorité 1, 2, 3…)",
            span: 4,
            numbered: true,
            columns: [
              { key: "titre", label: "Titre (ex. Corriger l’anémie)", type: "text" },
              { key: "encadre", label: "Message principal (encadré rose)", type: "textarea" },
              { key: "conseils", label: "Conseils (une ligne par conseil)", type: "textarea" },
            ],
            rows: free(3),
          },
          {
            type: "textarea",
            key: "f9.entrainement_intro",
            label: "Programme d’entraînement : introduction (encadré)",
            hint: "Vide : « Une stratégie d’entraînement personnalisée a été mise en place et discutée avec Coach Alioune. »",
            span: 4,
          },
          { type: "textarea", key: "f9.entrainement", label: "Programme d’entraînement : points (une ligne par point, en plus de F1)", span: 4 },
          {
            type: "grid",
            key: "f9.recommandations",
            label: "Autres recommandations (ex. Recommandations anti-cholestérol)",
            span: 4,
            numbered: true,
            columns: [
              { key: "titre", label: "Titre", type: "text" },
              { key: "conseils", label: "Conseils (une ligne par conseil)", type: "textarea" },
              { key: "encadre", label: "Encadré rose", type: "textarea" },
            ],
            rows: free(3),
          },
          { type: "textarea", key: "f9.points_cles", label: "Points clés importants (une ligne par point)", span: 4 },
          { type: "textarea", key: "f9.prochaine", label: "Prochaine étape : message à la cliente", span: 4 },
          { type: "textarea", key: "f9.prochaine_liste", label: "« Avec un accompagnement structuré chez PAF, nous pouvons : » (une ligne par point)", span: 4 },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Mon suivi PAF (monthly point, section G)                            */
/* ------------------------------------------------------------------ */

export const PLAFOND_CAUSES = [
  "Observance alimentaire réelle (journal de 7 jours)",
  "Apport calorique et protéique réel",
  "Activité · pas · séances manquées",
  "Sommeil (durée · qualité · ISI)",
  "Stress (PSS-10) · fatigue (FSS)",
  "Médicaments (corticoïdes, antidépresseurs…)",
  "Cycle · équilibre hormonal · grossesse",
  "Rétention d’eau · sel · transit",
  "Bilan à refaire : TSH · glycémie · insuline · HOMA-IR · ferritine",
  "Hernie · douleur limitant l’activité",
] as const;

export const SUIVI_STATUS = ["En bonne voie", "Le corps change", "Plafonnée : on ajuste"] as const;

export const SUIVI_SECTIONS: Section[] = [
  {
    key: "S1",
    letter: "1",
    title: "Le point du mois",
    summary: "Mois du programme, date, contexte, prochain rendez-vous",
    subsections: [
      {
        key: "s1",
        title: "Le point du mois",
        hint: "Une mesure toutes les 4 semaines · M0 = consultation initiale (dossier médical).",
        fields: [
          { type: "choice", key: "s1.mois", label: "Mois du suivi", options: MONTHS, span: 2 },
          { type: "date", key: "s1.date", label: "Date du point" },
          { type: "number", key: "s1.semaine", label: "Semaine du programme" },
          { type: "text", key: "s1.contexte", label: "Contexte (cycle, voyage, maladie, Ramadan…)", span: 3 },
          { type: "date", key: "s1.prochain", label: "Prochain rendez-vous" },
        ],
      },
    ],
  },
  {
    key: "S2",
    letter: "2",
    title: "Mesures",
    summary: "Poids, composition, mensurations, indices et constantes",
    subsections: [
      {
        key: "s2a",
        title: "Poids et composition",
        fields: [
          { type: "number", key: "s2.poids", label: "Poids", unit: "kg" },
          { type: "number", key: "s2.mg_pct", label: "Masse grasse", unit: "%" },
          { type: "number", key: "s2.mg_kg", label: "Masse grasse", unit: "kg" },
          { type: "number", key: "s2.mm_kg", label: "Masse maigre", unit: "kg" },
          { type: "computed", key: "s2.imc", label: "IMC (taille du dossier M0)", compute: "imc", span: 2 },
          { type: "computed", key: "s2.variation", label: "Variation du poids depuis le point précédent", compute: "variation", span: 2 },
        ],
      },
      {
        key: "s2b",
        title: "Mensurations (cm)",
        fields: [
          { type: "number", key: "s2.cou", label: "Tour de cou", unit: "cm" },
          { type: "number", key: "s2.poitrine", label: "Tour de poitrine", unit: "cm" },
          { type: "number", key: "s2.ventre", label: "Tour de ventre (taille)", unit: "cm" },
          { type: "number", key: "s2.zone", label: "Niveau de la zone concernée", unit: "cm" },
          { type: "number", key: "s2.basventre", label: "Bas-ventre", unit: "cm" },
          { type: "number", key: "s2.hanches", label: "Hanches", unit: "cm" },
          { type: "text", key: "s2.cuisse", label: "Cuisse G · D (cm)" },
          { type: "text", key: "s2.bras", label: "Bras G · D (cm)" },
          { type: "computed", key: "s2.whtr", label: "WHtR · Waist-to-Height Ratio", compute: "whtr", span: 2 },
          { type: "computed", key: "s2.whr", label: "WHR · Waist-to-Hip Ratio", compute: "whr", span: 2 },
        ],
      },
      {
        key: "s2c",
        title: "Constantes",
        fields: [
          { type: "text", key: "s2.ta", label: "Tension (mmHg)", hint: "ex. 125/80" },
          { type: "number", key: "s2.fc", label: "FC de repos", unit: "bpm" },
          { type: "number", key: "s2.spo2", label: "SpO₂", unit: "%" },
        ],
      },
    ],
  },
  {
    key: "S3",
    letter: "3",
    title: "Tests",
    summary: "Mêmes conditions à chaque mesure : après échauffement, même ordre",
    subsections: [
      {
        key: "s3a",
        title: "Cardio-respiratoire",
        fields: [
          { type: "number", key: "s3.p0", label: "Ruffier P0", unit: "bpm" },
          { type: "number", key: "s3.p1", label: "Ruffier P1", unit: "bpm" },
          { type: "number", key: "s3.p2", label: "Ruffier P2", unit: "bpm" },
          { type: "computed", key: "s3.ird", label: "IRD", compute: "ird" },
        ],
      },
      {
        key: "s3b",
        title: "Haut du corps et sangle",
        fields: [
          { type: "text", key: "s3.davies", label: "Davies : 1ᵉʳ · 2ᵉ · 3ᵉ intervalle", span: 2 },
          { type: "text", key: "s3.pushup", label: "Push-up (répétitions · forme)", span: 2 },
          { type: "number", key: "s3.planche", label: "Planche", unit: "s" },
          { type: "number", key: "s3.sorensen", label: "Sorensen", unit: "s" },
          { type: "number", key: "s3.pullup", label: "Pull-up", unit: "rép." },
        ],
      },
      {
        key: "s3c",
        title: "Membres inférieurs, mobilité et paroi abdominale",
        fields: [
          { type: "text", key: "s3.squat", label: "Squat · overhead squat (observation)", span: 2 },
          { type: "text", key: "s3.scapulaire", label: "Mobilité scapulaire W · T · Y", span: 2 },
          { type: "text", key: "s3.cheville", label: "Dorsiflexion genou-mur G · D (cm)", span: 2 },
          { type: "text", key: "s3.diastasis", label: "Diastasis : au-dessus · niveau · sous (doigts · cm)", span: 2 },
          { type: "choice", key: "s3.bombement", label: "Bombement à l’effort", options: YES_NO },
          { type: "scale", key: "s3.hernie_eva", label: "Douleur de la hernie (EVA /10)", min: 0, max: 10, span: 3 },
        ],
      },
    ],
  },
  {
    key: "S4",
    letter: "4",
    title: "Échelles et symptômes",
    summary: "Énergie et EVA à chaque visite · FSS, ISI et PSS-10 à M3 et M6",
    subsections: [
      {
        key: "s4a",
        title: "Énergie et symptômes (0 à 10)",
        fields: [
          { type: "scale", key: "s4.energie", label: "Énergie /10 (10 = excellente)", min: 0, max: 10, span: 4 },
          { type: "scale", key: "s4.eva1", label: "Douleur EVA · zone 1", min: 0, max: 10, span: 3 },
          { type: "text", key: "s4.eva1_zone", label: "Zone 1" },
          { type: "scale", key: "s4.eva2", label: "Douleur EVA · zone 2", min: 0, max: 10, span: 3 },
          { type: "text", key: "s4.eva2_zone", label: "Zone 2" },
          { type: "scale", key: "s4.ballonnements", label: "Ballonnements", min: 0, max: 10, span: 4 },
          { type: "scale", key: "s4.reflux", label: "Reflux · brûlures", min: 0, max: 10, span: 4 },
          { type: "scale", key: "s4.abdo", label: "Douleurs abdominales", min: 0, max: 10, span: 4 },
        ],
      },
      {
        key: "s4b",
        title: "Échelles validées (à M3 et M6)",
        hint: "À remplir à M3 et M6 seulement ; laissez vide les autres mois.",
        fields: [questionnaire("s4.fss", "fss"), questionnaire("s4.isi", "isi"), questionnaire("s4.pss", "pss")],
      },
    ],
  },
  {
    key: "S5",
    letter: "5",
    title: "Observance",
    summary: "Séances, marche, eau, alimentation",
    subsections: [
      {
        key: "s5",
        title: "Observance",
        fields: [
          { type: "number", key: "s5.realisees", label: "Séances réalisées" },
          { type: "number", key: "s5.prevues", label: "Séances prévues" },
          { type: "number", key: "s5.marche", label: "Marche", unit: "min/jour" },
          { type: "number", key: "s5.eau", label: "Eau", unit: "L/jour" },
          { type: "scale", key: "s5.alimentaire", label: "Observance alimentaire /10", min: 0, max: 10, span: 4 },
        ],
      },
    ],
  },
  {
    key: "S6",
    letter: "6",
    title: "Où j’en suis · algorithme de plafond",
    summary: "Lecture de l’évolution, causes d’un plafond et décision du médecin",
    subsections: [
      {
        key: "s6",
        title: "Où j’en suis",
        hint: "Le poids a-t-il baissé d’au moins 1 % en 4 semaines ? Sinon, les mensurations ou la masse grasse ont-elles baissé ? Sinon : plafond. Deux plafonds consécutifs : réévaluation médicale complète.",
        fields: [
          { type: "computed", key: "s6.suggestion", label: "Lecture automatique", compute: "plafond", span: 4 },
          { type: "choice", key: "s6.statut", label: "Où j’en suis", options: SUIVI_STATUS, span: 4 },
          { type: "choice", key: "s6.causes", label: "Plafond : causes analysées", multiple: true, other: true, span: 4, options: PLAFOND_CAUSES },
          {
            type: "choice",
            key: "s6.decision",
            label: "Décision du médecin",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Ajuster l’alimentation",
              "Ajuster l’entraînement",
              "Traiter le sommeil ou le stress",
              "Bilan sanguin de contrôle",
              "Orienter vers un spécialiste (cas par cas)",
            ],
          },
        ],
      },
    ],
  },
  {
    key: "S7",
    letter: "7",
    title: "Journal et consignes",
    summary: "Ressenti, douleurs, ce qui a marché, ajustements, objectif et consignes",
    subsections: [
      {
        key: "s7",
        title: "Journal de suivi",
        fields: [
          { type: "textarea", key: "s7.ressenti", label: "Remarques et ressenti de la cliente", span: 2 },
          { type: "textarea", key: "s7.douleurs", label: "Douleurs rapportées (zone · EVA · déclencheur)", span: 2 },
          { type: "textarea", key: "s7.bien", label: "Ce qui a bien marché ce mois-ci", span: 2 },
          { type: "textarea", key: "s7.ajustements", label: "Ce que nous ajustons", span: 2 },
          { type: "textarea", key: "s7.objectif", label: "Mon objectif des 4 prochaines semaines", span: 2 },
          { type: "textarea", key: "s7.consignes", label: "Mes consignes", span: 2 },
        ],
      },
    ],
  },
  {
    key: "S8",
    letter: "8",
    title: "Cibles à 6 mois",
    summary: "Reprises du point précédent : à ajuster si besoin",
    subsections: [
      {
        key: "s8",
        title: "Cibles à 6 mois",
        hint: "Pré-remplies depuis le point précédent ou le dossier médical (poids souhaité).",
        fields: [
          { type: "number", key: "s8.poids", label: "Poids", unit: "kg" },
          { type: "number", key: "s8.mg_pct", label: "Masse grasse", unit: "%" },
          { type: "number", key: "s8.ventre", label: "Tour de taille · zone suivie", unit: "cm" },
          { type: "number", key: "s8.whtr", label: "WHtR" },
          { type: "number", key: "s8.ird", label: "IRD" },
          { type: "number", key: "s8.fc", label: "FC de repos", unit: "bpm" },
          { type: "number", key: "s8.planche", label: "Planche", unit: "s" },
          { type: "number", key: "s8.energie", label: "Énergie", unit: "/10" },
        ],
      },
    ],
  },
];

export const sectionsFor = (kind: DossierKind) =>
  ({ dossier: DOSSIER_SECTIONS, suivi: SUIVI_SECTIONS, checking: CHECKING_SECTIONS })[kind];

export const KIND_LABEL: Record<DossierKind, string> = { dossier: "Dossier médical", suivi: "Mon suivi PAF", checking: "Checking trimestriel" };

/** The form used for a consultation type. */
export const kindForType = (type: string): DossierKind => 
  type === CHECKING_TYPE ? "checking" : type === "Bilan de suivi" ? "suivi" : "dossier";

/* ------------------------------------------------------------------ */
/* Keys                                                                */
/* ------------------------------------------------------------------ */

export const statusKey = (sectionKey: string) => `_status.${sectionKey}`;
export const cellKey = (fieldKey: string, rowKey: string, colKey: string) => `${fieldKey}.${rowKey}.${colKey}`;

/** Every answer key a form accepts, with the expected value shape. */
export function answerKeys(kind: DossierKind): Map<string, "text" | "list"> {
  const keys = new Map<string, "text" | "list">();
  for (const section of sectionsFor(kind)) {
    keys.set(statusKey(section.key), "text");
    for (const sub of section.subsections)
      for (const f of sub.fields) {
        switch (f.type) {
          case "note":
          case "computed":
            break;
          case "choice":
            keys.set(f.key, f.multiple ? "list" : "text");
            if (f.other) keys.set(`${f.key}.autre`, "text");
            break;
          case "grid":
            for (const r of f.rows) for (const c of f.columns) keys.set(cellKey(f.key, r.key, c.key), "text");
            break;
          case "questionnaire":
            f.items.forEach((_, i) => keys.set(`${f.key}.${i + 1}`, "text"));
            break;
          default:
            keys.set(f.key, "text");
        }
      }
  }
  return keys;
}

export type SectionState = "todo" | "done" | "skipped";
export const sectionState = (answers: Answers, key: string): SectionState => {
  const v = answers[statusKey(key)];
  return v === "done" || v === "skipped" ? v : "todo";
};

/** The form is complete once every section is either completed or marked "non réalisée". */
export const isComplete = (kind: DossierKind, answers: Answers) =>
  sectionsFor(kind).every((s) => sectionState(answers, s.key) !== "todo");
