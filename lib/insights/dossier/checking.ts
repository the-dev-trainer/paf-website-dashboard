/**
 * The quarterly checking form (no server code here). Every 3 months the client
 * is seen again: what changed in their health, the measurements and tests
 * compared with the start and the previous point, the results of the last
 * 3 months and the plan for the next 3. Same field format as schema.ts.
 */
import type { Section } from "./schema";

/** The consultation type that opens this form. */
export const CHECKING_TYPE = "Checking trimestriel";

/** A checking is due every 3 months. */
export const CHECKING_EVERY_MONTHS = 3;

const YES_NO = ["Oui", "Non"] as const;

export const CHECKING_SECTIONS: Section[] = [
  {
    key: "K1",
    letter: "1",
    title: "Le checking",
    summary: "Date, numéro, contexte et objectifs fixés la dernière fois",
    subsections: [
      {
        key: "k1",
        title: "Le checking",
        hint: "Un checking tous les 3 mois. L’identité et la taille viennent du dossier médical quand il existe.",
        fields: [
          { type: "number", key: "k1.numero", label: "Checking n°" },
          { type: "date", key: "k1.date", label: "Date du checking" },
          { type: "date", key: "k1.prochain", label: "Prochain checking" },
          { type: "date", key: "k1.naissance", label: "Date de naissance" },
          { type: "choice", key: "k1.sexe", label: "Sexe", options: ["Femme", "Homme"] },
          { type: "text", key: "k1.contexte", label: "Contexte (cycle, voyage, maladie, Ramadan…)", span: 3 },
          { type: "textarea", key: "k1.objectifs", label: "Objectifs fixés pour ces 3 mois", hint: "Repris du checking précédent.", span: 4 },
        ],
      },
    ],
  },
  {
    key: "K2",
    letter: "2",
    title: "Santé depuis le dernier point",
    summary: "Nouveaux problèmes, douleurs, traitements, examens",
    subsections: [
      {
        key: "k2a",
        title: "Ce qui a changé",
        fields: [
          {
            type: "choice",
            key: "k2.evenements",
            label: "Depuis le dernier point",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Aucun changement",
              "Blessure",
              "Maladie",
              "Hospitalisation ou opération",
              "Nouveau diagnostic",
              "Nouveau traitement",
              "Traitement arrêté",
              "Grossesse",
            ],
          },
          { type: "textarea", key: "k2.details", label: "Précisions", span: 2 },
          { type: "textarea", key: "k2.traitements", label: "Traitements et compléments en cours", span: 2 },
          { type: "textarea", key: "k2.examens", label: "Examens ou bilans faits depuis (résultats)", span: 4 },
        ],
      },
      {
        key: "k2b",
        title: "Douleurs et signes d’alerte",
        fields: [
          { type: "scale", key: "k2.eva", label: "Douleur principale (EVA /10)", min: 0, max: 10, span: 3 },
          { type: "text", key: "k2.eva_zone", label: "Zone" },
          {
            type: "choice",
            key: "k2.alertes",
            label: "Signes d’alerte rapportés",
            multiple: true,
            span: 4,
            options: ["Douleur dans la poitrine", "Malaise", "Palpitations", "Essoufflement anormal", "Vertiges", "Aucun"],
          },
        ],
      },
    ],
  },
  {
    key: "K3",
    letter: "3",
    title: "Mesures",
    summary: "Poids, composition, mensurations et constantes",
    subsections: [
      {
        key: "k3a",
        title: "Poids et composition",
        fields: [
          { type: "number", key: "k3.taille", label: "Taille", unit: "cm" },
          { type: "number", key: "k3.poids", label: "Poids", unit: "kg" },
          { type: "number", key: "k3.mg_pct", label: "Masse grasse", unit: "%" },
          { type: "number", key: "k3.mm_kg", label: "Masse maigre", unit: "kg" },
          { type: "computed", key: "k3.imc", label: "IMC", compute: "imc", span: 2 },
          { type: "computed", key: "k3.variation", label: "Variation du poids depuis le point précédent", compute: "variation", span: 2 },
        ],
      },
      {
        key: "k3b",
        title: "Mensurations (cm)",
        fields: [
          { type: "number", key: "k3.poitrine", label: "Tour de poitrine", unit: "cm" },
          { type: "number", key: "k3.ventre", label: "Tour de ventre (taille)", unit: "cm" },
          { type: "number", key: "k3.hanches", label: "Hanches", unit: "cm" },
          { type: "text", key: "k3.cuisse", label: "Cuisse G · D (cm)" },
          { type: "text", key: "k3.bras", label: "Bras G · D (cm)" },
          { type: "computed", key: "k3.whtr", label: "WHtR · Waist-to-Height Ratio", compute: "whtr", span: 2 },
          { type: "computed", key: "k3.whr", label: "WHR · Waist-to-Hip Ratio", compute: "whr", span: 2 },
        ],
      },
      {
        key: "k3c",
        title: "Constantes",
        fields: [
          { type: "text", key: "k3.ta", label: "Tension (mmHg)", hint: "ex. 125/80" },
          { type: "number", key: "k3.fc", label: "FC de repos", unit: "bpm" },
          { type: "number", key: "k3.spo2", label: "SpO₂", unit: "%" },
          { type: "computed", key: "k3.tension", label: "Lecture de la tension", compute: "tension" },
        ],
      },
    ],
  },
  {
    key: "K4",
    letter: "4",
    title: "Tests physiques",
    summary: "Endurance, force, sangle et mobilité, dans les mêmes conditions que la dernière fois",
    subsections: [
      {
        key: "k4a",
        title: "Endurance (Ruffier-Dickson)",
        fields: [
          { type: "number", key: "k4.p0", label: "Ruffier P0", unit: "bpm" },
          { type: "number", key: "k4.p1", label: "Ruffier P1", unit: "bpm" },
          { type: "number", key: "k4.p2", label: "Ruffier P2", unit: "bpm" },
          { type: "computed", key: "k4.ird", label: "IRD", compute: "ird" },
        ],
      },
      {
        key: "k4b",
        title: "Force, sangle et mobilité",
        fields: [
          { type: "number", key: "k4.planche", label: "Planche", unit: "s" },
          { type: "number", key: "k4.sorensen", label: "Sorensen", unit: "s" },
          { type: "number", key: "k4.pushup", label: "Push-up", unit: "rép." },
          { type: "number", key: "k4.squats", label: "Squats en 1 minute", unit: "rép." },
          { type: "text", key: "k4.technique", label: "Squat : qualité du mouvement", span: 2 },
          { type: "text", key: "k4.mobilite", label: "Mobilité (épaules, hanches, chevilles)", span: 2 },
        ],
      },
    ],
  },
  {
    key: "K5",
    letter: "5",
    title: "Mode de vie et assiduité",
    summary: "Séances, énergie, sommeil, stress, alimentation",
    subsections: [
      {
        key: "k5a",
        title: "Assiduité sur les 3 mois",
        fields: [
          { type: "number", key: "k5.realisees", label: "Séances réalisées", hint: "Comptées dans le dashboard." },
          { type: "number", key: "k5.prevues", label: "Séances prévues" },
          { type: "number", key: "k5.marche", label: "Marche", unit: "min/jour" },
          { type: "number", key: "k5.eau", label: "Eau", unit: "L/jour" },
        ],
      },
      {
        key: "k5b",
        title: "Ressenti (0 à 10)",
        fields: [
          { type: "scale", key: "k5.energie", label: "Énergie (10 = excellente)", min: 0, max: 10, span: 4 },
          { type: "scale", key: "k5.sommeil", label: "Qualité du sommeil (10 = excellente)", min: 0, max: 10, span: 4 },
          { type: "number", key: "k5.sommeil_h", label: "Heures de sommeil", unit: "h/nuit" },
          { type: "scale", key: "k5.stress", label: "Stress (10 = très élevé)", min: 0, max: 10, span: 4 },
          { type: "scale", key: "k5.alimentation", label: "Respect du plan alimentaire (10 = total)", min: 0, max: 10, span: 4 },
          { type: "textarea", key: "k5.habitudes", label: "Alimentation et habitudes : remarques", span: 4 },
        ],
      },
    ],
  },
  {
    key: "K6",
    letter: "6",
    title: "Bilan des 3 mois",
    summary: "Objectifs atteints, progrès, difficultés, satisfaction",
    subsections: [
      {
        key: "k6",
        title: "Bilan des 3 mois",
        fields: [
          {
            type: "choice",
            key: "k6.atteinte",
            label: "Objectifs fixés",
            span: 4,
            options: ["Atteints", "Partiellement atteints", "Non atteints", "Pas d’objectif fixé"],
          },
          { type: "textarea", key: "k6.progres", label: "Progrès constatés", span: 2 },
          { type: "textarea", key: "k6.difficultes", label: "Difficultés rencontrées", span: 2 },
          { type: "textarea", key: "k6.ressenti", label: "Ressenti du client", span: 4 },
          { type: "scale", key: "k6.satisfaction", label: "Satisfaction du client sur l’accompagnement", hint: "Pour l’équipe : n’apparaît pas dans le compte rendu.", min: 0, max: 10, span: 4 },
        ],
      },
    ],
  },
  {
    key: "K7",
    letter: "7",
    title: "Plan des 3 prochains mois",
    summary: "Décision, objectifs, entraînement, nutrition et consignes",
    subsections: [
      {
        key: "k7",
        title: "Plan des 3 prochains mois",
        hint: "Une ligne par élément : chaque ligne devient un point du compte rendu.",
        fields: [
          {
            type: "choice",
            key: "k7.decision",
            label: "Décision",
            multiple: true,
            other: true,
            span: 4,
            options: [
              "Poursuivre le programme",
              "Augmenter l’intensité",
              "Alléger le programme",
              "Revoir la nutrition",
              "Bilan sanguin de contrôle",
              "Orienter vers un spécialiste (cas par cas)",
            ],
          },
          { type: "textarea", key: "k7.objectifs", label: "Objectifs des 3 prochains mois", span: 4 },
          { type: "textarea", key: "k7.entrainement", label: "Entraînement", span: 2 },
          { type: "textarea", key: "k7.nutrition", label: "Nutrition", span: 2 },
          { type: "textarea", key: "k7.consignes", label: "Consignes et points de vigilance", span: 4 },
          { type: "choice", key: "k7.apte", label: "Apte à poursuivre l’activité physique", options: YES_NO, span: 2 },
        ],
      },
    ],
  },
];
