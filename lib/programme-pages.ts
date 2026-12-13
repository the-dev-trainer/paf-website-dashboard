/**
 * Content of the online programme pages (/cours-en-ligne/<slug>), keyed by slug.
 * Titles and short descriptions live in lib/site.ts (`programmes`); the price
 * is PROGRAMME_PRICE. Photos come from /public/images/.
 */
import type { ImageRef } from "@/lib/site";

const photo = (src: string, alt: string, focus?: string): ImageRef => ({ src, alt, placeholder: alt, focus });
const univers = (name: string, alt: string, focus?: string) => photo(`/images/univers/${name}.jpg`, alt, focus);

export type ProgrammePage = {
  /** Words of the title shown in purple. */
  accent: string;
  hero: ImageRef;
  forWho: string[];
  focus: { title: string; text: string }[];
  /** Optional note (e.g. "start with a consultation"). */
  note?: { text: string; link: { label: string; href: string } };
};

/** How every online programme works, shown on each page. */
export const programmeSteps = [
  { title: "Inscrivez-vous", text: "Écrivez-nous sur WhatsApp pour rejoindre le programme." },
  { title: "On fait le point", text: "Nous échangeons sur votre niveau, vos objectifs et vos contraintes." },
  {
    title: "Avancez à votre rythme",
    text: "Vous suivez vos séances de chez vous, avec une progression planifiée semaine après semaine.",
  },
];

export const programmePages: Record<string, ProgrammePage> = {
  "perte-de-poids": {
    accent: "de poids",
    hero: univers("salle-8", "Course sur tapis dans la salle Peak Athletic Force", "50% 45%"),
    forWho: [
      "Vous voulez perdre du poids durablement, sans régime extrême.",
      "Vous reprenez le sport après une longue pause.",
      "Vous voulez des repères clairs, semaine après semaine.",
    ],
    focus: [
      { title: "Un entraînement structuré", text: "Des séances progressives qui associent renforcement et cardio." },
      { title: "La régularité", text: "Un rythme réaliste, pensé pour tenir dans la durée." },
      {
        title: "La composition corporelle",
        text: "Des objectifs centrés sur votre corps, pas seulement sur le chiffre de la balance.",
      },
    ],
  },
  "prise-de-muscle": {
    accent: "de muscle",
    hero: photo("/images/programmes/prise-de-muscle.jpg", "Dips aux anneaux pendant une séance de force", "55% 35%"),
    forWho: [
      "Vous voulez gagner en force et en masse musculaire.",
      "Vous vous entraînez déjà mais vous stagnez.",
      "Vous voulez une progression planifiée plutôt que des séances au hasard.",
    ],
    focus: [
      { title: "La force", text: "Des exercices de base, travaillés avec une technique propre." },
      { title: "Le développement musculaire", text: "Volume et intensité ajustés pour construire du muscle." },
      { title: "La progression", text: "Une progression planifiée semaine après semaine." },
    ],
  },
  "reeducation-et-exercices": {
    accent: "et exercices",
    hero: univers("cas-genoux", "Exercice de stabilité du genou sur ballon, encadré par Coach Alioune", "45% 50%"),
    forWho: [
      "Vous reprenez le sport après une douleur ou une blessure.",
      "Vous voulez améliorer votre mobilité et la qualité de vos mouvements.",
      "Vous souhaitez reprendre confiance dans votre corps, à votre rythme.",
    ],
    focus: [
      { title: "La mobilité", text: "Retrouver de l’amplitude et de l’aisance dans vos articulations." },
      { title: "Le renforcement", text: "Des exercices progressifs pour soutenir et protéger le corps." },
      { title: "La qualité du mouvement", text: "Bouger mieux avant de bouger plus." },
    ],
    note: {
      text: "Vous avez une pathologie, une douleur importante ou vous avez été opéré(e) ? Commencez par une consultation générale : le médecin évalue avant que le corps ne force.",
      link: { label: "Voir la consultation générale", href: "/consultations/generale" },
    },
  },
  "entrainement-fonctionnel": {
    accent: "fonctionnel",
    hero: univers("seance-elastique", "Exercice à l’élastique encadré par Coach Alioune", "50% 50%"),
    forWho: [
      "Vous voulez être plus fort et plus à l’aise dans les gestes du quotidien.",
      "Vous aimez varier les exercices.",
      "Vous voulez découvrir la callisthénie.",
    ],
    focus: [
      { title: "La callisthénie", text: "Le poids du corps comme principal outil de travail." },
      { title: "La coordination", text: "Des mouvements complets qui font travailler le corps ensemble." },
      { title: "La force fonctionnelle", text: "Une force utile, à l’entraînement comme au quotidien." },
    ],
  },
  "calisthenics-femmes": {
    accent: "femmes",
    hero: photo("/images/programmes/calisthenics-femmes.jpg", "Une cliente aux barres parallèles, aidée par son coach", "60% 35%"),
    forWho: [
      "Vous voulez apprendre la callisthénie dans un programme pensé pour les femmes.",
      "Vous débutez, ou vous voulez progresser sur les mouvements au poids du corps.",
      "Vous voulez gagner en force et en confiance.",
    ],
    focus: [
      { title: "Les bases", text: "Apprendre les mouvements au poids du corps, étape par étape." },
      { title: "La force", text: "Construire une force réelle, mouvement après mouvement." },
      { title: "La confiance", text: "Voir ses progrès et oser des mouvements plus avancés." },
    ],
  },
};
