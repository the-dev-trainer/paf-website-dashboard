/**
 * Content of the consultation pages (/consultations/<slug>), keyed by slug.
 * Titles, prices and short descriptions live in lib/site.ts (`consultations`).
 * Photos come from the portfolio (/public/images/univers/).
 */
import type { ImageRef } from "@/lib/site";

const photo = (name: string, alt: string, focus?: string): ImageRef => ({
  src: `/images/univers/${name}.jpg`,
  alt,
  placeholder: alt,
  focus,
});

export type ConsultationPage = {
  /** Second line of the big title ("Consultation" / accent). */
  accent: string;
  professional: string;
  professionalRole: string;
  duration: string;
  hero: ImageRef;
  why: { eyebrow: string; title: string; text: string[]; image: ImageRef };
  moments: { title: string; items: { title: string; text: string; image: ImageRef }[] };
  after: { title: string; accent: string; steps: { title: string; text: string }[] };
};

const doctor = { professional: "Dr Aroua Dellale", professionalRole: "Médecin généraliste" };

export const consultationPages: Record<string, ConsultationPage> = {
  generale: {
    ...doctor,
    accent: "générale",
    duration: "1 h",
    hero: photo("consultation-mesures", "Le médecin prend les mesures d’une cliente pendant la consultation", "50% 40%"),
    why: {
      eyebrow: "Pourquoi la consultation",
      title: "Tout commence par une consultation",
      text: [
        "Aucun programme ne démarre sans elle. Le médecin prend le temps d’écouter, d’examiner et de mesurer.",
        "Le médecin évalue avant que le corps ne force : il valide ce qui est possible, et comment.",
      ],
      image: photo("examen-mobilite", "Dr Aroua analyse la mobilité d’une cliente", "50% 45%"),
    },
    moments: {
      title: "pendant la consultation",
      items: [
        {
          title: "L’entretien",
          text: "Vos antécédents, votre mode de vie, vos douleurs éventuelles et vos objectifs.",
          image: photo("consultation-entretien", "Entretien entre une patiente et le médecin", "55% 50%"),
        },
        {
          title: "La tension",
          text: "Prise de la tension artérielle, avant tout effort.",
          image: photo("consultation-tension", "Prise de tension par le médecin", "50% 50%"),
        },
        {
          title: "Le dossier",
          text: "Vos informations sont réunies dans un dossier de suivi.",
          image: photo("consultation-dossier", "Le médecin remplit le dossier d’une cliente", "50% 50%"),
        },
        {
          title: "Les mesures",
          text: "Des mensurations pour suivre l’évolution de votre corps.",
          image: photo("consultation-mesures", "Prise de mesures au mètre ruban", "50% 50%"),
        },
        {
          title: "L’adipomètre",
          text: "La mesure des plis cutanés, pour estimer la composition corporelle.",
          image: photo("consultation-adipometre", "Mesure du pli cutané à l’adipomètre", "50% 45%"),
        },
        {
          title: "La mobilité",
          text: "Des tests de mobilité et de souplesse des articulations.",
          image: photo("consultation-mobilite", "Test de mobilité de la hanche", "55% 50%"),
        },
      ],
    },
    after: {
      title: "Le médecin et le coach",
      accent: "construisent ensemble",
      steps: [
        { title: "Consulter", text: "Bilan complet et analyse de mobilité avec le médecin." },
        { title: "Personnaliser", text: "Le coach construit votre programme sur la base du bilan validé par le médecin." },
        { title: "Suivre", text: "Le médecin et le coach ajustent ensemble jusqu’à l’atteinte de vos objectifs." },
      ],
    },
  },

  nutritionnelle: {
    ...doctor,
    accent: "nutritionnelle",
    duration: "1 h",
    hero: photo("nutrition-coach", "Coach Alioune boit dans son shaker, sachet de complément à la main", "50% 35%"),
    why: {
      eyebrow: "Nutrition personnalisée",
      title: "Un plan alimentaire sur mesure",
      text: [
        "Prise de masse, sèche ou rééquilibrage : un plan alimentaire adapté à votre mode de vie et à vos objectifs.",
        "Dr Aroua élabore votre stratégie nutritionnelle en tenant compte de vos objectifs, de vos habitudes alimentaires, de vos besoins physiologiques et de vos éventuelles contraintes médicales.",
      ],
      image: photo("nutrition-shaker", "Shaker et complément posés au sol de la salle", "62% 50%"),
    },
    moments: {
      title: "pendant la consultation",
      items: [
        {
          title: "Vos habitudes",
          text: "Ce que vous mangez, à quel rythme, et votre mode de vie.",
          image: photo("consultation-entretien", "Entretien entre une patiente et Dr Aroua", "55% 50%"),
        },
        {
          title: "Les mesures",
          text: "Des mensurations pour fixer votre point de départ.",
          image: photo("consultation-mesures", "Prise de mesures au mètre ruban", "50% 50%"),
        },
        {
          title: "La composition",
          text: "La mesure des plis cutanés, pour adapter les apports à votre corps.",
          image: photo("consultation-adipometre", "Mesure du pli cutané à l’adipomètre", "50% 45%"),
        },
        {
          title: "Votre plan",
          text: "Une stratégie nutritionnelle claire, adaptée à vos objectifs.",
          image: photo("consultation-dossier", "Le médecin prépare le plan d’une cliente", "50% 50%"),
        },
      ],
    },
    after: {
      title: "Un suivi",
      accent: "qui s’ajuste",
      steps: [
        { title: "Analyser", text: "Vos habitudes alimentaires et votre composition corporelle." },
        { title: "Adapter", text: "Un plan qui tient compte de vos objectifs et de vos contraintes médicales." },
        { title: "Suivre", text: "Suivi des indicateurs de progression et ajustement des recommandations." },
      ],
    },
  },

  diastasis: {
    ...doctor,
    accent: "diastasis",
    duration: "1 h",
    hero: photo("examen-etirement", "Exercice de rééducation au sol guidé par le médecin", "50% 60%"),
    why: {
      eyebrow: "Femme et maternité",
      title: "Refermer le diastasis après le post-partum",
      text: [
        "Des séances de rééducation abdominale pour aider la femme à refermer son diastasis après le post-partum.",
        "Un travail respiratoire et un renforcement profond, encadrés par un médecin et adaptés à votre récupération.",
      ],
      image: photo("diastasis", "Abdomen présentant un diastasis", "35% 50%"),
    },
    moments: {
      title: "pendant la consultation",
      items: [
        {
          title: "L’évaluation",
          text: "Le médecin examine la sangle abdominale et l’écart entre les abdominaux.",
          image: photo("examen-sol", "Le médecin examine une patiente allongée", "50% 60%"),
        },
        {
          title: "La respiration",
          text: "Un travail respiratoire pour réactiver la sangle abdominale profonde.",
          image: photo("mouvement-ballon", "Exercice guidé sur ballon", "50% 50%"),
        },
        {
          title: "Comprendre",
          text: "Dr Aroua a conçu une affiche pour expliquer le diastasis simplement.",
          image: photo("affiche-diastasis", "Affiche médicale sur le diastasis conçue par Dr Aroua", "50% 50%"),
        },
      ],
    },
    after: {
      title: "Une rééducation",
      accent: "pas à pas",
      steps: [
        { title: "Évaluer", text: "Bilan de la sangle abdominale avec le médecin." },
        { title: "Rééduquer", text: "Travail respiratoire et renforcement profond, à votre rythme." },
        { title: "Suivre", text: "Un suivi régulier de l’évolution du diastasis." },
      ],
    },
  },
};
