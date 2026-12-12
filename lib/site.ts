/**
 * Peak Athletic Force: central site content.
 *
 * Every piece of copy, navigation entry and image reference used on the
 * homepage lives here, so future pages (consultations, online courses…)
 * can reuse the same data.
 *
 * IMAGES: set `src` to a file placed in /public/images/… (e.g.
 * "/images/hero/coach-alioune-01.jpg"). While `src` is null, a styled
 * placeholder is rendered instead.
 *
 * PLACEHOLDERS: any text between [brackets] must be confirmed / replaced.
 */

export type ImageRef = {
  src: string | null;
  alt: string;
  /** Short label shown on the placeholder while no photo is provided. */
  placeholder: string;
  /** Tiny base64 preview shown while the photo loads (optional). */
  blur?: string;
  /** CSS object-position for the photo (e.g. "50% 30%"). */
  focus?: string;
};

export const site = {
  name: "Peak Athletic Force",
  shortName: "PAF",
  tagline: "Coaching sportif et santé",
  description:
    "Coaching sportif, consultations santé et programmes en ligne avec Coach Aroua et Coach Alioune. Calisthenics, renforcement, mobilité et nutrition.",
  url: "https://www.peakathleticforce.com", // [domaine à confirmer]
};

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export const routes = {
  home: "/",
  hero: "/#accueil",
  consultations: "/#consultations",
  programmes: "/#programmes",
  contact: "/#contact",
  /** Coach login for PAF Insights (the coaches' dashboard). */
  login: "/connexion",
  consultation: (slug: string) => `/consultations/${slug}`,
  programme: (slug: string) => `/cours-en-ligne/${slug}`,
};

/* ------------------------------------------------------------------ */
/* Consultations                                                       */
/* ------------------------------------------------------------------ */

export type Consultation = {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  image: ImageRef;
  /** Not shown on the site until its title and text are confirmed. */
  draft?: boolean;
};

const allConsultations: Consultation[] = [
  {
    slug: "generale",
    title: "Consultation générale",
    shortTitle: "Générale",
    description:
      "Un premier échange approfondi pour faire le point sur votre condition physique, votre mode de vie et vos objectifs, afin de définir ensemble l’accompagnement qui vous correspond.",
    image: {
      src: null,
      alt: "Consultation générale chez Peak Athletic Force",
      placeholder: "Photo : consultation générale",
    },
  },
  {
    slug: "nutritionnelle",
    title: "Consultation nutritionnelle",
    shortTitle: "Nutritionnelle",
    description:
      "Un temps dédié à vos habitudes alimentaires, pour construire des repères clairs et réalistes au service de votre santé, de votre énergie et de vos objectifs sportifs.",
    image: {
      src: null,
      alt: "Consultation nutritionnelle chez Peak Athletic Force",
      placeholder: "Photo : consultation nutritionnelle",
    },
  },
  {
    slug: "a-confirmer",
    draft: true,
    title: "Consultation [intitulé à confirmer]",
    shortTitle: "[Intitulé à confirmer]",
    description:
      "[Description à confirmer] Ce troisième format de consultation sera présenté ici dès que son intitulé et son contenu auront été validés.",
    image: {
      src: null,
      alt: "Consultation Peak Athletic Force",
      placeholder: "Photo : 3e consultation",
    },
  },
];

/** Consultations shown on the site (drafts are hidden). */
export const consultations = allConsultations.filter((c) => !c.draft);

/* ------------------------------------------------------------------ */
/* Online programmes                                                   */
/* ------------------------------------------------------------------ */

export type Programme = {
  slug: string;
  title: string;
  description: string;
  image: ImageRef;
};

export const programmes: Programme[] = [
  {
    slug: "perte-de-poids",
    title: "Perte de poids",
    description:
      "Un programme progressif qui associe entraînement structuré et régularité, pour avancer durablement vers vos objectifs de composition corporelle.",
    image: {
      src: "/images/hero/fondateurs-aroua-alioune.jpg", // TODO: dedicated photo for this programme
      alt: "Programme en ligne Perte de poids",
      placeholder: "Photo : perte de poids",
      focus: "50% 35%",
    },
  },
  {
    slug: "prise-de-muscle",
    title: "Prise de muscle",
    description:
      "Des séances orientées force et développement musculaire, avec une progression planifiée semaine après semaine.",
    image: {
      src: "/images/fondateurs/coach-alioune.jpg", // TODO: dedicated photo for this programme
      alt: "Programme en ligne Prise de muscle",
      placeholder: "Photo : prise de muscle",
      focus: "50% 40%",
    },
  },
  {
    slug: "reeducation-et-exercices",
    title: "Rééducation et exercices",
    description:
      "Mobilité, renforcement et qualité du mouvement : des exercices pensés pour reprendre confiance dans votre corps, à votre rythme.",
    image: {
      src: "/images/fondateurs/coach-aroua.jpg", // TODO: dedicated photo for this programme
      alt: "Programme en ligne Rééducation et exercices",
      placeholder: "Photo : rééducation & mobilité",
      focus: "50% 45%",
    },
  },
  {
    slug: "entrainement-fonctionnel",
    title: "Entraînement fonctionnel",
    description:
      "Calisthenics et mouvements fonctionnels pour gagner en force, en coordination et en aisance, à l’entraînement comme au quotidien.",
    image: {
      src: "/images/hero/seance-entrainement.jpg", // TODO: dedicated photo for this programme
      alt: "Programme en ligne Entraînement fonctionnel",
      placeholder: "Photo : entraînement fonctionnel",
      focus: "55% 60%",
    },
  },
];

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export type NavLink = { label: string; href: string };
export type NavItem = NavLink & {
  children?: NavLink[];
  /** Link shown at the bottom of a dropdown ("see all"). */
  overview?: NavLink;
};

export const mainNav: NavItem[] = [
  { label: "Accueil", href: routes.hero },
  {
    label: "Consultations",
    href: routes.consultations,
    children: consultations.map((c) => ({
      label: c.title,
      href: routes.consultation(c.slug),
    })),
    overview: { label: "Découvrir nos consultations", href: routes.consultations },
  },
  {
    label: "Nos cours en ligne",
    href: routes.programmes,
    children: programmes.map((p) => ({
      label: p.title,
      href: routes.programme(p.slug),
    })),
    overview: { label: "Voir tous les programmes", href: routes.programmes },
  },
  { label: "Contact", href: routes.contact },
];

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export type HeroSlide = ImageRef & {
  /** Caption shown discreetly in the hero corner. */
  caption: string;
  /** CSS object-position for the photo (e.g. "50% 30%"). */
  focus?: string;
};

export const heroSlides: HeroSlide[] = [
  {
    src: "/images/hero/fondateurs-aroua-alioune.jpg",
    alt: "Coach Aroua et Coach Alioune, fondateurs de Peak Athletic Force, devant le logo PAF",
    placeholder: "Photo : les fondateurs",
    caption: "Coach Aroua & Coach Alioune",
    focus: "50% 30%",
    blur: "data:image/jpeg;base64,/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAPAAwDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABQQG/8QAHxAAAgICAgMBAAAAAAAAAAAAAQIDEQAFBCESExVB/8QAFQEBAQAAAAAAAAAAAAAAAAAAAQL/xAAVEQEBAAAAAAAAAAAAAAAAAAAAAf/aAAwDAQACEQMRAD8Af5PISAurFKVfKr/MrgkjmgSRSCGF9ZgdjO30pg7sw9d94tqJGOuiIdhYurwqn//Z",
  },
  {
    src: "/images/hero/seance-entrainement.jpg",
    alt: "Coach Alioune accompagne Coach Aroua lors d’un exercice d’équilibre sur ballon",
    placeholder: "Photo : séance d’entraînement",
    caption: "En séance",
    focus: "55% 45%",
    blur: "data:image/jpeg;base64,/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAPAAwDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABgEE/8QAHhAAAgEEAwEAAAAAAAAAAAAAAQIDAAQRIQUSMRP/xAAVAQEBAAAAAAAAAAAAAAAAAAAAAf/EABYRAQEBAAAAAAAAAAAAAAAAAAEAIf/aAAwDAQACEQMRAD8ATS/IqI2YBvQKyQyxzKWbRyQRRS/5aWe/jlQlWUYxnVW35m5SLr0Q79qaQcv/2Q==",
  },
];

/* ------------------------------------------------------------------ */
/* Why PAF                                                             */
/* ------------------------------------------------------------------ */

export const values = [
  {
    title: "On commence par vous écouter",
    text: "Votre histoire, votre emploi du temps, vos douleurs éventuelles. On en parle avant de vous proposer quoi que ce soit.",
  },
  {
    title: "Du terrain, pas de la théorie",
    text: "Calisthenics, force, conditionnement, mobilité. On enseigne ce qu’on pratique nous-mêmes chaque semaine.",
  },
  {
    title: "La santé dans son ensemble",
    text: "L’entraînement, l’alimentation et la récupération vont ensemble. On les travaille ensemble.",
  },
  {
    title: "Un rythme qui tient dans la durée",
    text: "Des objectifs réalistes, des étapes claires, et des ajustements quand la vie s’en mêle.",
  },
];

/* ------------------------------------------------------------------ */
/* Founders                                                            */
/* ------------------------------------------------------------------ */

export const founders = [
  {
    name: "Coach Aroua",
    role: "Co-fondatrice",
    // TODO: replace with Aroua's own words (background, specialities).
    bio: "Coach Aroua accompagne chaque personne sur sa santé, sa mobilité et ses habitudes au quotidien, avec une attention particulière au suivi.",
    image: {
      src: "/images/fondateurs/coach-aroua.jpg",
      alt: "Portrait de Coach Aroua, co-fondatrice de Peak Athletic Force",
      placeholder: "Portrait : Coach Aroua",
      blur: "data:image/jpeg;base64,/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAPAAwDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABQQG/8QAHhAAAgICAgMAAAAAAAAAAAAAAQMCEgAEBjERIVH/xAAVAQEBAAAAAAAAAAAAAAAAAAABAv/EABYRAQEBAAAAAAAAAAAAAAAAAAEAEf/aAAwDAQACEQMRAD8AUfEa64idQuRERloUuo8gdZmOROYrc1KsNDIGuLxYPfff3BVq1b//2Q==",
    } satisfies ImageRef,
  },
  {
    name: "Coach Alioune",
    role: "Co-fondateur",
    // TODO: replace with Alioune's own words (background, specialities).
    bio: "Coach Alioune encadre les séances de force, de calisthenics et d’entraînement fonctionnel. Il construit des progressions claires, adaptées au niveau de chacun.",
    image: {
      src: "/images/fondateurs/coach-alioune.jpg",
      alt: "Portrait de Coach Alioune, co-fondateur de Peak Athletic Force",
      placeholder: "Portrait : Coach Alioune",
      blur: "data:image/jpeg;base64,/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAOAAwDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAABQb/xAAhEAACAgEDBQEAAAAAAAAAAAABAgMEAAURIQYSFSIxQf/EABQBAQAAAAAAAAAAAAAAAAAAAAL/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwBPWrMtCurCyFcsOP0jFadhLNWOWNwwYfckOqpWMqSS+3aSoAxDQpT4xNtwNzwMBP/Z",
    } satisfies ImageRef,
  },
];

/* ------------------------------------------------------------------ */
/* Contact & social                                                    */
/* ------------------------------------------------------------------ */

/** Set `href` once the real value is known; null renders plain text. */
export const contact = {
  email: { label: "[adresse e-mail à confirmer]", href: null as string | null },
  phone: { label: "[numéro de téléphone à confirmer]", href: null as string | null },
  address: { label: "[adresse postale à confirmer]" },
};

export const socials: { label: string; handle: string; href: string | null }[] = [
  { label: "Instagram", handle: "[@compte à confirmer]", href: null },
  { label: "TikTok", handle: "[à confirmer]", href: null },
  { label: "YouTube", handle: "[à confirmer]", href: null },
  { label: "LinkedIn", handle: "[à confirmer]", href: null },
];
