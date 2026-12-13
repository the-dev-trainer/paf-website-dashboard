/**
 * "Notre univers" page: content taken from the Peak Athletic Force
 * portfolio (2026). Photos live in /public/images/univers/.
 */
import type { ImageRef } from "@/lib/site";

const photo = (name: string, alt: string, focus?: string): ImageRef => ({
  src: `/images/univers/${name}.jpg`,
  alt,
  placeholder: alt,
  focus,
});

/** A numbered item (badge + title + optional text). */
export type Point = { title: string; text?: string };

/* ------------------------------------------------------------------ */
/* 01 · Cover                                                          */
/* ------------------------------------------------------------------ */

export const cover = {
  eyebrow: "Portfolio · 2026",
  title: ["Que le", "mouvement", "soit ton"],
  accent: "médicament",
  place: ["Centre médico-sportif", "Fann Hock, Dakar"],
  image: photo("couverture-docteure", "Dr Aroua de dos, veste « Doctor », devant le logo Peak Athletic Force", "50% 30%"),
};

/* ------------------------------------------------------------------ */
/* 02 · Qui sommes-nous                                                */
/* ------------------------------------------------------------------ */

export const about = {
  eyebrow: "Qui sommes-nous",
  title: "Là où la médecine rencontre",
  accent: "la performance",
  paragraphs: [
    "Peak Athletic Force est un centre médico-sportif installé à Fann Hock, à Dakar. Un médecin et des coachs y travaillent ensemble, dans une salle intimiste pensée pour le one-on-one.",
    "Nous accompagnons celles et ceux qui veulent se remettre en forme, et aussi ceux qu’une pathologie, une douleur ou une opération éloigne du sport.",
  ],
  image: photo("fondateurs-duo", "Dr Aroua et Coach Alioune, bras croisés, dans la salle Peak Athletic Force", "50% 35%"),
};

/* ------------------------------------------------------------------ */
/* 03 · Ce que nous proposons                                          */
/* ------------------------------------------------------------------ */

export const offer = {
  eyebrow: "Ce que nous proposons",
  title: "Une prise en charge",
  accent: "complète",
  note: "Packs mensuels disponibles · Réduction à partir de 3 mois",
  items: [
    {
      title: "Consultation médicale",
      text: "Bilan complet et analyse de mobilité.",
      image: photo("consultation-tension", "Le médecin examine une patiente en consultation", "40% 50%"),
    },
    {
      title: "Sport et performance",
      text: "Force, masse musculaire, mobilité, endurance.",
      image: photo("seance-fente", "Coach Alioune accompagne une fente en séance", "45% 50%"),
    },
    {
      title: "Entraînement fonctionnel",
      text: "Programmes structurés, progressions mesurées.",
      image: photo("seance-elastique", "Exercice avec élastique guidé par le coach", "50% 50%"),
    },
    {
      title: "Nutrition personnalisée",
      text: "Prise de masse, sèche ou rééquilibrage.",
      image: photo("nutrition-shaker", "Shaker et complément posés au sol de la salle", "62% 50%"),
    },
    {
      title: "Consultation hormonale",
      text: "Fatigue, prise de poids, troubles du sommeil.",
      image: photo("consultation-entretien", "Entretien entre une patiente et Dr Aroua", "60% 50%"),
    },
    {
      title: "Rééducation diastasis",
      text: "Travail respiratoire et renforcement profond.",
      image: photo("diastasis", "Abdomen présentant un diastasis", "35% 50%"),
    },
  ],
};

/* ------------------------------------------------------------------ */
/* 04 · Pourquoi nous                                                  */
/* ------------------------------------------------------------------ */

export const whyUs = {
  eyebrow: "Pourquoi nous",
  title: "Pourquoi Peak Athletic Force ?",
  points: [
    { title: "Un médecin valide chaque programme" },
    { title: "100 % personnalisé : aucun client n’a le même programme" },
    { title: "Sport, nutrition et santé en un seul lieu" },
    { title: "Un espace privé et discret" },
    { title: "Un entraînement adapté à votre pathologie" },
    { title: "Une progression mesurée et suivie" },
  ] satisfies Point[],
  image: photo("equipe-pourquoi", "Coach Alioune et Dr Aroua devant le rack de musculation", "50% 40%"),
};

/* ------------------------------------------------------------------ */
/* 05 · Expertise                                                      */
/* ------------------------------------------------------------------ */

export const expertise = {
  eyebrow: "Expertise",
  title: ["Trois", "métiers,"],
  accent: ["Un seul", "suivi"],
  items: [
    {
      title: "La médecine",
      text: "Bilan complet et analyse de mobilité. Le médecin valide ce qui est possible, et comment.",
      image: photo("examen-mobilite", "Dr Aroua analyse la mobilité d’une cliente", "50% 45%"),
    },
    {
      title: "Le mouvement",
      text: "Force, mobilité, endurance. Le coach construit le programme et corrige chaque geste.",
      image: photo("mouvement-ballon", "Coach Alioune corrige un exercice sur ballon", "50% 45%"),
    },
    {
      title: "La nutrition",
      text: "Plan alimentaire sur mesure, adapté à votre mode de vie et à vos objectifs.",
      image: photo("nutrition-coach", "Coach Alioune boit dans son shaker, sachet de complément à la main", "50% 35%"),
    },
  ],
};

/* ------------------------------------------------------------------ */
/* 06–07 · Fondateurs                                                  */
/* ------------------------------------------------------------------ */

export const aroua = {
  eyebrow: "Cofondatrice",
  firstName: "Dr Aroua",
  lastName: "Dellale",
  titles: ["Médecin généraliste", "Personal trainer certifiée", "Fitness nutrition guide"],
  bio: "Plus de 10 ans à allier médecine, sport et nutrition. Sportive depuis l’enfance, elle est passionnée par les hormones, la naturopathie et le mode de vie. Elle adapte chaque prise en charge à la réalité de chaque patient, homme ou femme.",
  quote: "Je ne te donne pas un programme. Je construis une méthode autour de toi.",
  timeline: [
    { year: "2025", label: "Doctorat d’État en médecine, FMPO – UCAD" },
    { year: "2025", label: "Pilates Reformer, Méthode Monday" },
    { year: "2023", label: "Certified Personal Fitness Trainer, IFBB" },
    { year: "2019", label: "Monitorat de fitness, INSEPS Dakar" },
    { year: "2016", label: "Formation des entraîneurs de kickboxing" },
    { year: "2012", label: "Ceinture noire 1er dan de kickboxing, WAKO" },
  ],
  image: photo("dr-aroua", "Portrait de Dr Aroua Dellale devant le logo Peak Athletic Force", "45% 30%"),
};

export const alioune = {
  eyebrow: "Cofondateur",
  firstName: "Coach",
  lastName: "Alioune Faye",
  titles: ["Coach callisthénie certifié"],
  bio: "10 ans de pratique sportive intensive et 3 ans d’expérience en coaching. Expert en transformation physique, entraînement fonctionnel et adaptation des programmes, pour révéler le meilleur de chaque athlète.",
  quote: "La performance se construit, étape par étape.",
  gallery: [
    photo("alioune-figure", "Coach Alioune en figure de callisthénie aux barres", "50% 55%"),
    photo("alioune-dips", "Coach Alioune aux barres parallèles", "50% 50%"),
    photo("alioune-poirier", "Coach Alioune en équilibre sur les mains", "50% 45%"),
  ],
  image: photo("coach-alioune", "Portrait de Coach Alioune Faye accoudé à une barre de traction", "50% 40%"),
};

/* ------------------------------------------------------------------ */
/* 08 · La consultation                                                */
/* ------------------------------------------------------------------ */

export const consultation = {
  eyebrow: "La consultation",
  title: ["Tout", "commence", "par une"],
  accent: "consultation",
  text: "Aucun programme ne démarre sans elle. Le médecin prend le temps d’écouter, d’examiner et de mesurer.",
  steps: ["Consulter", "Personnaliser", "Suivre"],
  moments: [
    { label: "L’entretien", image: photo("consultation-entretien", "Entretien entre une patiente et le médecin", "55% 50%") },
    { label: "La tension", image: photo("consultation-tension", "Prise de tension par le médecin", "50% 50%") },
    { label: "Le dossier", image: photo("consultation-dossier", "Le médecin remplit le dossier d’une cliente", "50% 50%") },
    { label: "Les mesures", image: photo("consultation-mesures", "Prise de mesures au mètre ruban", "50% 50%") },
    { label: "L’adipomètre", image: photo("consultation-adipometre", "Mesure du pli cutané à l’adipomètre", "50% 45%") },
    { label: "La mobilité", image: photo("consultation-mobilite", "Test de mobilité de la hanche", "55% 50%") },
  ],
};

/* ------------------------------------------------------------------ */
/* 09–10 · L’examen, en séance                                         */
/* ------------------------------------------------------------------ */

export const exam = {
  eyebrow: "L’examen",
  title: "Le médecin évalue",
  accent: "avant que le corps ne force",
  images: [
    photo("examen-sol", "Le médecin examine une cliente allongée", "50% 60%"),
    photo("examen-etirement", "Évaluation de la souplesse des jambes au sol", "50% 60%"),
    photo("examen-mobilite", "Évaluation de la flexion du dos", "50% 50%"),
    photo("examen-tension", "Prise de tension avant l’effort", "55% 50%"),
  ],
};

export const inSession = {
  eyebrow: "En séance",
  title: "Le coach corrige",
  accent: "chaque geste",
  text: "Coach Alioune reste à côté de vous du début à la fin : il place, il guide, il corrige.",
  images: [
    photo("seance-fente", "Coach Alioune ajuste une fente", "45% 55%"),
    photo("seance-gainage", "Correction d’un gainage au sol", "50% 55%"),
    photo("seance-elastique", "Exercice à l’élastique encadré", "50% 55%"),
    photo("seance-halteres", "Exercice aux haltères en position assise", "55% 55%"),
  ],
};

/* ------------------------------------------------------------------ */
/* 11 · Nos réalisations                                               */
/* ------------------------------------------------------------------ */

export const realisations = {
  eyebrow: "Nos réalisations",
  title: ["Ce que", "nous", "avons", "fait"],
  accent: "jusqu’ici",
  text: "Des personnes aux besoins très différents, suivies par un médecin et un coach. Voici ce que nous avons réellement réalisé.",
  items: [
    { title: "Diastasis", text: "Rééducation abdominale pour aider à refermer le diastasis après le post-partum." },
    { title: "Post-partum", text: "Séances de rééducation post-partum." },
    { title: "Grossesse", text: "Suivi d’une femme enceinte durant sa grossesse." },
    { title: "Fibromyalgie", text: "Renforcement musculaire adapté à cette pathologie." },
    { title: "Gonarthrose", text: "Suivi de femmes atteintes de gonarthrose." },
    { title: "Articulations", text: "Accompagnement d’hommes ayant des problèmes d’articulation." },
    { title: "Post-opératoire", text: "Aide à des patients opérés du genou ou d’une articulation." },
    { title: "Métabolique", text: "Suivi de femmes avec diabète, hypertension et autres troubles métaboliques." },
    { title: "Hormonal", text: "Suivi de femmes atteintes de SOPK ou d’endométriose." },
  ],
};

/* ------------------------------------------------------------------ */
/* 12–14 · Cas suivis                                                  */
/* ------------------------------------------------------------------ */

export const maternity = {
  eyebrow: "Cas suivis",
  title: "Femme",
  accent: "et maternité",
  points: [
    { title: "Diastasis", text: "Des séances de rééducation abdominale pour aider la femme à refermer son diastasis après le post-partum." },
    { title: "Post-partum", text: "Des séances de rééducation post-partum." },
    { title: "Grossesse", text: "Le suivi d’une femme enceinte durant sa grossesse." },
  ] satisfies Point[],
  images: {
    diastasis: photo("diastasis", "Abdomen présentant un diastasis", "30% 50%"),
    poster: photo("affiche-diastasis", "Affiche médicale sur le diastasis conçue par Dr Aroua", "50% 50%"),
    session: photo("examen-etirement", "Exercice de rééducation au sol guidé par le médecin", "50% 60%"),
  },
};

export const joints = {
  eyebrow: "Cas suivis",
  title: "Genoux, articulations",
  accent: "et post-opératoire",
  points: [
    { title: "Gonarthrose", text: "Le suivi de femmes atteintes de gonarthrose." },
    { title: "Problèmes articulaires", text: "L’accompagnement d’hommes ayant des problèmes d’articulation." },
    { title: "Après une opération", text: "Nous avons aidé des patients en post-opératoire d’une chirurgie du genou ou d’une articulation." },
  ] satisfies Point[],
  image: photo("cas-genoux", "Exercice de stabilité du genou sur ballon, encadré par Coach Alioune", "45% 50%"),
};

export const otherCases = [
  {
    eyebrow: "Cas suivis",
    title: "Fibromyalgie",
    accent: "",
    text: "Nous avons intégré le renforcement musculaire chez une personne atteinte de fibromyalgie, avec un travail adapté à cette pathologie.",
    image: photo("cas-fibromyalgie", "Renforcement musculaire à la barre, guidé par Coach Alioune", "50% 55%"),
  },
  {
    eyebrow: "Cas suivis",
    title: "Métabolique",
    accent: "et hormonal",
    text: "Nous suivons des femmes atteintes de troubles ou de pathologies métaboliques : diabète, hypertension, ainsi que SOPK et endométriose.",
    image: photo("examen-tension", "Prise de tension d’une patiente par le médecin", "55% 45%"),
  },
];

/* ------------------------------------------------------------------ */
/* 15 · Le one-on-one                                                  */
/* ------------------------------------------------------------------ */

export const oneOnOne = {
  eyebrow: "Notre choix",
  title: "Pourquoi",
  accent: "le one-on-one ?",
  text: "Parce qu’une personne qui a mal, qui a été opérée ou qui a une pathologie ne peut pas être suivie dans la foule.",
  points: [
    { title: "Toute l’attention du coach" },
    { title: "Une correction immédiate" },
    { title: "Une séance adaptée à votre état du jour" },
    { title: "La discrétion, sans le regard des autres" },
  ] satisfies Point[],
  images: [
    photo("one-on-one-dips", "Coach Alioune assiste une cliente aux barres parallèles", "45% 40%"),
    photo("one-on-one-tableau", "Le médecin et le coach préparent un programme au tableau", "50% 50%"),
    photo("one-on-one-coach", "Coach Alioune prépare le matériel d’une séance", "50% 60%"),
  ],
};

/* ------------------------------------------------------------------ */
/* 16–17 · La salle                                                    */
/* ------------------------------------------------------------------ */

export const studio = {
  eyebrow: "La salle",
  title: ["Petite, intimiste."],
  accent: ["Pensée pour une", "seule personne."],
  hero: photo("salle-panorama", "Vue d’ensemble de la salle Peak Athletic Force", "50% 50%"),
  gallery: [
    photo("salle-1", "Barres parallèles et étagères lumineuses de la salle", "50% 50%"),
    photo("salle-2", "Espace barres de traction et espalier", "50% 50%"),
    photo("salle-3", "Coin entraînement fonctionnel avec ballon et corde", "50% 50%"),
    photo("salle-4", "Élastiques suspendus et banc de musculation", "50% 50%"),
    photo("salle-5", "Anneaux et espalier près de la fenêtre", "50% 50%"),
    photo("salle-6", "Coach Alioune sur le tapis de course", "50% 50%"),
    photo("salle-7", "Coach Alioune et Dr Aroua dans la salle", "50% 45%"),
    photo("salle-8", "Course sur tapis devant le rack d’haltères", "50% 50%"),
  ],
};

/* ------------------------------------------------------------------ */
/* 18 · Une seule équipe                                               */
/* ------------------------------------------------------------------ */

export const team = {
  eyebrow: "Une seule équipe",
  title: "Le médecin et le coach",
  accent: "construisent ensemble",
  text: [
    "Le médecin analyse votre corps et valide le bilan. Le coach construit le programme sur cette base.",
    "Ensuite, ils ajustent ensemble jusqu’à l’atteinte de vos objectifs.",
  ],
  images: [
    photo("equipe-tableau-large", "Le médecin et le coach écrivent un programme au tableau", "50% 40%"),
    photo("equipe-tableau", "Dr Aroua et Coach Alioune au tableau, de dos", "50% 40%"),
  ],
};

/* ------------------------------------------------------------------ */
/* 19 · Informer, sensibiliser                                         */
/* ------------------------------------------------------------------ */

export const awareness = {
  eyebrow: "Au-delà des séances",
  title: "Informer,",
  accent: "sensibiliser",
  text: "Nous ouvrons aussi la salle pour parler de santé. Dr Aroua y anime des ateliers d’information et conçoit des affiches médicales sur le cancer du sein et le diastasis.",
  images: [
    photo("atelier-1", "Dr Aroua anime un atelier d’information devant une affiche", "50% 40%"),
    photo("atelier-2", "Atelier de sensibilisation dans la salle", "50% 40%"),
    photo("atelier-affiche", "Affiche médicale sur le cancer du sein", "50% 50%"),
  ],
};

/* ------------------------------------------------------------------ */
/* 20 · Contact                                                        */
/* ------------------------------------------------------------------ */

export const closing = {
  title: ["Vous avez un", "objectif."],
  accent: ["Nous avons la", "méthode."],
  text: "Consultation sur rendez-vous.",
  phones: [
    { label: "+221 78 119 96 13", href: "tel:+221781199613" },
    { label: "+221 77 820 84 21", href: "tel:+221778208421" },
  ],
  whatsapp: "https://wa.me/221781199613",
  address: ["Fann Hock, Rue 53", "Résidence Loulou, Dakar"],
  email: "peakathleticforce@gmail.com",
  instagram: { handle: "@peak_athletic_force", href: "https://www.instagram.com/peak_athletic_force/" },
  hours: ["Lundi – samedi", "7 h – 21 h"],
  disclaimer:
    "Les photos illustrent notre travail et ne représentent pas forcément les cas décrits. Visages des clients floutés. Shooting : Sakoura Studio.",
  image: photo("alioune-poirier", "Coach Alioune en équilibre sur les mains aux parallettes", "50% 40%"),
};
