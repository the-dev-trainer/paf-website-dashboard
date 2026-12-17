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
    "Coaching sportif, consultations santé et programmes en ligne avec Docteur Aroua et Coach Alioune. Calisthenics, renforcement, mobilité et nutrition.",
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
  boutique: "/#boutique",
  contact: "/#contact",
  /** "Notre univers": the PAF portfolio page. */
  univers: "/notre-univers",
  /** Coach login for PAF Insights (the coaches' dashboard). */
  login: "/connexion",
  /** Client login for the client space (progress, sessions, bookings). */
  clientLogin: "/espace-client/connexion",
  /** Login of online programme members (videos and monthly access). */
  memberLogin: "/mon-programme/connexion",
  /** Online registration to a training pack (Standard, Gold, Premium). */
  register: "/inscription",
  /** Sign-up of a collaborator, who brings clients with a promo code. */
  collaborator: "/inscription/collaborateur",
  collaboratorLogin: "/espace-collaborateur/connexion",
  consultation: (slug: string) => `/consultations/${slug}`,
  programme: (slug: string) => `/cours-en-ligne/${slug}`,
  /** E-books: PDF books bought once (separate from the online programmes). */
  ebooks: "/ebooks",
  ebook: (slug: string) => `/ebooks/${slug}`,
  shopCategory: (slug: string) => `/boutique/${slug}`,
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
  /** Price in francs CFA, when the consultation can be booked online. */
  price?: number;
  /** Not shown on the site until its title and text are confirmed. */
  draft?: boolean;
};

const allConsultations: Consultation[] = [
  {
    slug: "generale",
    title: "Consultation générale",
    price: 30000,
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
    price: 30000,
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
    slug: "diastasis",
    title: "Consultation diastasis",
    shortTitle: "Diastasis",
    price: 15000,
    description:
      "Une consultation dédiée au diastasis après la grossesse : évaluation de la sangle abdominale, puis rééducation par le travail respiratoire et le renforcement profond.",
    image: {
      src: null,
      alt: "Consultation diastasis chez Peak Athletic Force",
      placeholder: "Photo : consultation diastasis",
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

/** Price of an online programme, in francs CFA (same for every programme). */
export const PROGRAMME_PRICE = 100000;

export const programmes: Programme[] = [
  {
    slug: "perte-de-poids",
    title: "Perte de poids",
    description:
      "Un programme progressif qui associe entraînement structuré et régularité, pour avancer durablement vers vos objectifs de composition corporelle.",
    image: {
      src: "/images/univers/salle-8.jpg",
      alt: "Programme en ligne Perte de poids : course sur tapis",
      placeholder: "Photo : perte de poids",
      focus: "50% 45%",
    },
  },
  {
    slug: "prise-de-muscle",
    title: "Prise de muscle",
    description:
      "Des séances orientées force et développement musculaire, avec une progression planifiée semaine après semaine.",
    image: {
      src: "/images/programmes/prise-de-muscle.jpg",
      alt: "Programme en ligne Prise de muscle : dips aux anneaux",
      placeholder: "Photo : prise de muscle",
      focus: "50% 35%",
    },
  },
  {
    slug: "reeducation-et-exercices",
    title: "Rééducation et exercices",
    description:
      "Mobilité, renforcement et qualité du mouvement : des exercices pensés pour reprendre confiance dans votre corps, à votre rythme.",
    image: {
      src: "/images/univers/cas-genoux.jpg",
      alt: "Programme en ligne Rééducation et exercices : stabilité du genou sur ballon",
      placeholder: "Photo : rééducation & mobilité",
      focus: "45% 50%",
    },
  },
  {
    slug: "entrainement-fonctionnel",
    title: "Entraînement fonctionnel",
    description:
      "Calisthenics et mouvements fonctionnels pour gagner en force, en coordination et en aisance, à l’entraînement comme au quotidien.",
    image: {
      src: "/images/univers/seance-elastique.jpg",
      alt: "Programme en ligne Entraînement fonctionnel : exercice à l’élastique",
      placeholder: "Photo : entraînement fonctionnel",
      focus: "50% 55%",
    },
  },
  {
    slug: "calisthenics-femmes",
    title: "Calisthenics femmes",
    description:
      "Un programme de calisthenics pensé pour les femmes : apprendre les mouvements au poids du corps, gagner en force et en confiance, étape par étape.",
    image: {
      src: "/images/programmes/calisthenics-femmes.jpg",
      alt: "Programme en ligne Calisthenics femmes : dips accompagnés par un coach",
      placeholder: "Photo : calisthenics femmes",
      focus: "60% 35%",
    },
  },
];

/* ------------------------------------------------------------------ */
/* Shop                                                                */
/* ------------------------------------------------------------------ */

/** Formats a price in francs CFA, e.g. 12000 → "12 000 FCFA". */
export const formatPrice = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;

export type ShopProduct = {
  /** Unique id, used by the cart. */
  id: string;
  name: string;
  /** Short note shown under the name (e.g. the print colour). */
  detail: string;
  /** Price in francs CFA. */
  price: number;
  /** Sizes the customer picks from; omit for one-size items. */
  sizes?: string[];
  image: ImageRef;
};

export type ShopCategory = {
  slug: string;
  title: string;
  description: string;
  /** Call to action shown on the category card. */
  cta: string;
  image: ImageRef;
  /** Heading of the category page's product list. */
  listTitle: string;
  /** Products listed on the category page; empty shows "bientôt disponible". */
  products: ShopProduct[];
};

/** Price of a PAF t-shirt, in francs CFA. */
const tshirtPrice = 12000;
const tshirtSizes = ["S", "M", "L", "XL", "XXL"];

/** WhatsApp number that receives shop orders (international format, digits only). */
export const shopWhatsApp = "221781199613";

export const shopCategories: ShopCategory[] = [
  {
    slug: "t-shirts",
    title: "T-shirts",
    description:
      "Les t-shirts Peak Athletic Force, pensés pour l’entraînement comme pour le quotidien. Portez les couleurs de la salle.",
    cta: "Voir les t-shirts",
    image: {
      src: "/images/boutique/t-shirt-paf.jpg",
      alt: "T-shirt noir Peak Athletic Force, vu de face avec le logo PAF et de dos avec le motif sabre",
      placeholder: "Photo : t-shirts PAF",
      blur: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQABLAEsAAD/4QCARXhpZgAATU0AKgAAAAgABAEaAAUAAAABAAAAPgEbAAUAAAABAAAARgEoAAMAAAABAAIAAIdpAAQAAAABAAAATgAAAAAAAAEsAAAAAQAAASwAAAABAAOgAQADAAAAAQABAACgAgAEAAAAAQAAAAygAwAEAAAAAQAAAAkAAAAA/+0AOFBob3Rvc2hvcCAzLjAAOEJJTQQEAAAAAAAAOEJJTQQlAAAAAAAQ1B2M2Y8AsgTpgAmY7PhCfv/AABEIAAkADAMBIgACEQEDEQH/xAAfAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgv/xAC1EAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/xAAfAQADAQEBAQEBAQEBAAAAAAAAAQIDBAUGBwgJCgv/xAC1EQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2wBDAAkJCQkJCRAJCRAWEBAQFh4WFhYWHiYeHh4eHiYuJiYmJiYmLi4uLi4uLi43Nzc3NzdAQEBAQEhISEhISEhISEj/2wBDAQsMDBIREh8RER9LMyozS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0v/3QAEAAH/2gAMAwEAAhEDEQA/AOrmv/Gf9s6nbwqPs8MDvbsYiVZsAqFPdueeSM9q6PwxcaxdaSs+sZEzO2AyeW20HA3L6/0ro6KAP//Z",
    },
    listTitle: "Cinq couleurs, un même esprit.",
    products: [
      {
        id: "t-shirt-noir",
        name: "T-shirt PAF noir",
        detail: "Logo blanc et violet",
        price: tshirtPrice,
        sizes: tshirtSizes,
        image: {
          src: "/images/boutique/t-shirt-paf.jpg",
          alt: "T-shirt PAF noir, vu de face et de dos avec le motif sabre",
          placeholder: "Photo : t-shirt noir",
          blur: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQABLAEsAAD/4QCARXhpZgAATU0AKgAAAAgABAEaAAUAAAABAAAAPgEbAAUAAAABAAAARgEoAAMAAAABAAIAAIdpAAQAAAABAAAATgAAAAAAAAEsAAAAAQAAASwAAAABAAOgAQADAAAAAQABAACgAgAEAAAAAQAAAAygAwAEAAAAAQAAAAkAAAAA/+0AOFBob3Rvc2hvcCAzLjAAOEJJTQQEAAAAAAAAOEJJTQQlAAAAAAAQ1B2M2Y8AsgTpgAmY7PhCfv/AABEIAAkADAMBIgACEQEDEQH/xAAfAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgv/xAC1EAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/xAAfAQADAQEBAQEBAQEBAAAAAAAAAQIDBAUGBwgJCgv/xAC1EQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2wBDAAkJCQkJCRAJCRAWEBAQFh4WFhYWHiYeHh4eHiYuJiYmJiYmLi4uLi4uLi43Nzc3NzdAQEBAQEhISEhISEhISEj/2wBDAQsMDBIREh8RER9LMyozS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0v/3QAEAAH/2gAMAwEAAhEDEQA/AOrmv/Gf9s6nbwqPs8MDvbsYiVZsAqFPdueeSM9q6PwxcaxdaSs+sZEzO2AyeW20HA3L6/0ro6KAP//Z",
        },
      },
      {
        id: "t-shirt-blanc",
        name: "T-shirt PAF blanc",
        detail: "Logo et motif noirs",
        price: tshirtPrice,
        sizes: tshirtSizes,
        image: {
          src: "/images/boutique/t-shirt-paf-blanc.webp",
          alt: "T-shirt PAF blanc, vu de face avec le logo noir et de dos avec le motif sabre noir",
          placeholder: "Photo : t-shirt blanc",
          blur: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD/4QCmRXhpZgAATU0AKgAAAAgAAwESAAMAAAABAAEAAAExAAIAAAAHAAAAModpAAQAAAABAAAAOgAAAABQaWNhc2EAAAAFkAAABwAAAAQwMjIwoAEAAwAAAAEAAQAAoAIABAAAAAEAAAAMoAMABAAAAAEAAAAJpCAAAgAAACEAAAB8AAAAADk3OTNjMjg1MWY3MTIyZjEwMDAwMDAwMDAwMDAwMDAwAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgACQAMAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMACQkJCQkJEAkJEBYQEBAWHhYWFhYeJh4eHh4eJi4mJiYmJiYuLi4uLi4uLjc3Nzc3N0BAQEBASEhISEhISEhISP/bAEMBCwwMEhESHxERH0szKjNLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS//dAAQAAf/aAAwDAQACEQMRAD8A9oZ5g7BRwBkcU63aV4VacbXPUCp6KAP/2Q==",
        },
      },
      {
        id: "t-shirt-violet",
        name: "T-shirt PAF violet",
        detail: "Logo et motif blancs",
        price: tshirtPrice,
        sizes: tshirtSizes,
        image: {
          src: "/images/boutique/t-shirt-paf-violet.webp",
          alt: "T-shirt PAF violet, vu de face avec le logo blanc et de dos avec le motif sabre blanc",
          placeholder: "Photo : t-shirt violet",
          blur: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD/4QCmRXhpZgAATU0AKgAAAAgAAwESAAMAAAABAAEAAAExAAIAAAAHAAAAModpAAQAAAABAAAAOgAAAABQaWNhc2EAAAAFkAAABwAAAAQwMjIwoAEAAwAAAAEAAQAAoAIABAAAAAEAAAAMoAMABAAAAAEAAAAJpCAAAgAAACEAAAB8AAAAADA5NjI5MjkxMjFkMzM1MWUwMDAwMDAwMDAwMDAwMDAwAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgACQAMAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMACQkJCQkJEAkJEBYQEBAWHhYWFhYeJh4eHh4eJi4mJiYmJiYuLi4uLi4uLjc3Nzc3N0BAQEBASEhISEhISEhISP/bAEMBCwwMEhESHxERH0szKjNLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS//dAAQAAf/aAAwDAQACEQMRAD8A7q5vvFa6rfQwRKbeKFngYoSGbAIAOeW68dK3tBm1K401JdWXbMWbgrtO0EgZHritmiqbGf/Z",
        },
      },
      {
        id: "t-shirt-vert-militaire",
        name: "T-shirt PAF vert militaire",
        detail: "Logo et motif blancs",
        price: tshirtPrice,
        sizes: tshirtSizes,
        image: {
          src: "/images/boutique/t-shirt-paf-vert-militaire.webp",
          alt: "T-shirt PAF vert militaire, vu de face avec le logo blanc et de dos avec le motif sabre blanc",
          placeholder: "Photo : t-shirt vert militaire",
          blur: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD/4QCmRXhpZgAATU0AKgAAAAgAAwESAAMAAAABAAEAAAExAAIAAAAHAAAAModpAAQAAAABAAAAOgAAAABQaWNhc2EAAAAFkAAABwAAAAQwMjIwoAEAAwAAAAEAAQAAoAIABAAAAAEAAAAMoAMABAAAAAEAAAAJpCAAAgAAACEAAAB8AAAAADAxYjU3YjU1Njg5NGQ3ZTEwMDAwMDAwMDAwMDAwMDAwAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgACQAMAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMACQkJCQkJEAkJEBYQEBAWHhYWFhYeJh4eHh4eJi4mJiYmJiYuLi4uLi4uLjc3Nzc3N0BAQEBASEhISEhISEhISP/bAEMBCwwMEhESHxERH0szKjNLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS//dAAQAAf/aAAwDAQACEQMRAD8A7+4vfE66newwRAwRwloWKEhmwMAHuetbehzajPpyS6ou2YluCu04BwMj1xWvRSsB/9k=",
        },
      },
      {
        id: "t-shirt-gris",
        name: "T-shirt PAF gris",
        detail: "Logo et motif noirs",
        price: tshirtPrice,
        sizes: tshirtSizes,
        image: {
          src: "/images/boutique/t-shirt-paf-gris.webp",
          alt: "T-shirt PAF gris chiné, vu de face avec le logo noir et de dos avec le motif sabre noir",
          placeholder: "Photo : t-shirt gris",
          blur: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD/4QCmRXhpZgAATU0AKgAAAAgAAwESAAMAAAABAAEAAAExAAIAAAAHAAAAModpAAQAAAABAAAAOgAAAABQaWNhc2EAAAAFkAAABwAAAAQwMjIwoAEAAwAAAAEAAQAAoAIABAAAAAEAAAAMoAMABAAAAAEAAAAJpCAAAgAAACEAAAB8AAAAADk3NzkwMmFlZmM2NTk0NzQwMDAwMDAwMDAwMDAwMDAwAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgACQAMAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMACQkJCQkJEAkJEBYQEBAWHhYWFhYeJh4eHh4eJi4mJiYmJiYuLi4uLi4uLjc3Nzc3N0BAQEBASEhISEhISEhISP/bAEMBCwwMEhESHxERH0szKjNLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS//dAAQAAf/aAAwDAQACEQMRAD8A9Xln1QXU6RoDGqEodpwTgYAPrVvTZLuWzSS+XbKc5GMYq/RQB//Z",
        },
      },
    ],
  },
  {
    slug: "materiel-de-sport",
    title: "Matériel de sport",
    description:
      "Le matériel que nous utilisons en séance, sélectionné par les coachs pour s’entraîner efficacement à la maison.",
    cta: "Voir le matériel",
    image: {
      src: "/images/boutique/materiel-de-sport.webp",
      alt: "Matériel de calisthenics Peak Athletic Force : barres parallèles, paralettes, anneaux en bois, bande de strap et serviette",
      placeholder: "Photo : matériel de sport",
    },
    listTitle: "Le matériel des coachs.",
    // TODO: add products here, same shape as the t-shirts.
    products: [],
  },
];

/** Lowest price in a category, or null when it has no products yet. */
export const startingPrice = (c: ShopCategory) =>
  c.products.length ? Math.min(...c.products.map((p) => p.price)) : null;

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
  { label: "Notre univers", href: routes.univers },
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
  { label: "E-books", href: routes.ebooks },
  {
    label: "Notre boutique",
    href: routes.boutique,
    children: shopCategories.map((c) => ({
      label: c.title,
      href: routes.shopCategory(c.slug),
    })),
    overview: { label: "Découvrir la boutique", href: routes.boutique },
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
    alt: "Docteur Aroua et Coach Alioune, fondateurs de Peak Athletic Force, devant le logo PAF",
    placeholder: "Photo : les fondateurs",
    caption: "Docteur Aroua & Coach Alioune",
    focus: "50% 30%",
    blur: "data:image/jpeg;base64,/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAPAAwDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABQQG/8QAHxAAAgICAgMBAAAAAAAAAAAAAQIDEQAFBCESExVB/8QAFQEBAQAAAAAAAAAAAAAAAAAAAQL/xAAVEQEBAAAAAAAAAAAAAAAAAAAAAf/aAAwDAQACEQMRAD8Af5PISAurFKVfKr/MrgkjmgSRSCGF9ZgdjO30pg7sw9d94tqJGOuiIdhYurwqn//Z",
  },
  {
    src: "/images/hero/seance-entrainement.jpg",
    alt: "Coach Alioune accompagne Docteur Aroua lors d’un exercice d’équilibre sur ballon",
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

/** A bio paragraph, or a highlighted sentence shown as a pull quote. */
export type BioBlock = string | { quote: string };

export type Founder = {
  name: string;
  role: string;
  /** Qualifications shown as tags under the name. */
  titles: string[];
  bio: BioBlock[];
  image: ImageRef;
};

export const founders: Founder[] = [
  {
    name: "Docteur Aroua",
    role: "Co-fondatrice",
    titles: [
      "Médecin généraliste",
      "Nutrition & Suivi médico-sportif",
      "Co-fondatrice de Peak Athletic Force (PAF)",
    ],
    bio: [
      "Docteur Aroua est médecin généraliste et co-fondatrice de Peak Athletic Force. Elle intervient dans l’accompagnement médico-sportif des clients, en mettant son expertise médicale au service d’une approche globale, individualisée et durable de la santé et de la performance physique.",
      "Elle assure les consultations initiales, l’évaluation des besoins et l’analyse des paramètres de santé et de la composition corporelle, afin de mieux comprendre le profil de chaque client et d’orienter son accompagnement.",
      "Elle contribue également à l’élaboration et à l’adaptation des stratégies nutritionnelles, en tenant compte des objectifs, des habitudes alimentaires, des besoins physiologiques et des éventuelles contraintes médicales de chacun.",
      "Tout au long du parcours, elle assure un suivi régulier des indicateurs de progression, évalue les résultats et ajuste les recommandations lorsque cela est nécessaire. Son rôle est de veiller à ce que chaque client bénéficie d’un accompagnement cohérent, adapté et respectueux de sa santé.",
      { quote: "Sa vision repose sur une conviction essentielle : la performance physique durable commence par une santé comprise, évaluée et préservée." },
      "Au sein de Peak Athletic Force, elle contribue à faire le lien entre médecine, nutrition, santé et entraînement, afin d’offrir un accompagnement personnalisé qui place le bien-être et la progression du client au centre de chaque démarche.",
    ],
    image: {
      src: "/images/fondateurs/coach-aroua.jpg",
      alt: "Portrait de Docteur Aroua, co-fondatrice de Peak Athletic Force",
      placeholder: "Portrait : Docteur Aroua",
      blur: "data:image/jpeg;base64,/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAPAAwDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABQQG/8QAHhAAAgICAgMAAAAAAAAAAAAAAQMCEgAEBjERIVH/xAAVAQEBAAAAAAAAAAAAAAAAAAABAv/EABYRAQEBAAAAAAAAAAAAAAAAAAEAEf/aAAwDAQACEQMRAD8AUfEa64idQuRERloUuo8gdZmOROYrc1KsNDIGuLxYPfff3BVq1b//2Q==",
    } satisfies ImageRef,
  },
  {
    name: "Coach Alioune",
    role: "Co-fondateur",
    titles: [
      "Coach certifié en Calisthenics & Functional Training",
      "Co-fondateur de Peak Athletic Force (PAF)",
    ],
    bio: [
      "Coach Alioune est un professionnel de l’entraînement physique, certifié par la WSWCF Academy en calisthenics, spécialisé dans le développement de la force, la maîtrise du poids du corps et l’entraînement fonctionnel. Il assure également le développement et l’innovation technologique au sein de Peak Athletic Force.",
      "Son approche repose sur une compréhension approfondie des sciences de l’entraînement, de la biomécanique et des principes de développement de la force. Il conçoit des programmes structurés et des progressions individualisées, adaptés au niveau, aux capacités et aux objectifs de chaque pratiquant.",
      "À travers une méthodologie combinant rigueur, pédagogie et progression mesurable, il accompagne ses clients dans le développement de leurs capacités physiques : force, mobilité, endurance, coordination, contrôle moteur et maîtrise des mouvements avancés.",
      { quote: "Sa philosophie repose sur un principe fondamental : chaque progression doit être construite, comprise et maîtrisée." },
      "Au sein de Peak Athletic Force, il contribue à développer une approche moderne de l’accompagnement sportif, où la science de l’entraînement rencontre la pratique, la technologie et la performance durable.",
    ],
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
  email: { label: "peakathleticforce@gmail.com", href: "mailto:peakathleticforce@gmail.com" as string | null },
  phone: { label: "+221 78 119 96 13", href: "tel:+221781199613" as string | null },
  address: { label: "Fann Hock, Rue 53, Résidence Loulou, Dakar" },
};

export const socials: { label: string; handle: string; href: string | null }[] = [
  { label: "Instagram", handle: "@peak_athletic_force", href: "https://www.instagram.com/peak_athletic_force/" },
  { label: "TikTok", handle: "@peak.athletic.for", href: "https://www.tiktok.com/@peak.athletic.for" },
];
