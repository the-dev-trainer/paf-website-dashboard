/**
 * The training packs sold by PAF: shared by the website, the dashboard and the
 * server. Prices in francs CFA. Change them here only.
 */

/** Sold on the website and in the dashboard. */
export type Plan = "standard" | "gold" | "premium";
/** The weekly pack is only chosen in the dashboard. */
export type PackPlan = Plan | "weekly";

/** Price of one training session; also used for a custom number of sessions. */
export const SESSION_PRICE = 15000;
/** Initial consultation, paid once, inside the first Standard or Gold payment. */
export const CONSULTATION_PRICE = 20000;
/** Personalised nutrition of the Gold pack. */
export const NUTRITION_PRICE = 50000;
export const PLAN_SESSIONS = 12;

const TRAINING = PLAN_SESSIONS * SESSION_PRICE;

export type PlanInfo = {
  id: Plan;
  name: string;
  /** First month, consultation included. For Premium: the lowest price. */
  price: number;
  /** Following months, without the consultation. Null: set for each client. */
  renewalPrice: number | null;
  /** The price is set for each client by the co-founders. */
  custom: boolean;
  tagline: string;
  priceNote: string;
  features: string[];
};

export const PLANS: PlanInfo[] = [
  {
    id: "standard",
    name: "Standard",
    price: TRAINING + CONSULTATION_PRICE,
    renewalPrice: TRAINING,
    custom: false,
    tagline: "L’entraînement personnalisé, suivi de près.",
    priceNote: "Premier mois, consultation incluse. Renouvellement : 180 000 FCFA par mois.",
    features: [
      "Consultation médico-sportive initiale (payée une seule fois)",
      "12 séances d’entraînement personnel",
      "Entraînement et progression personnalisés",
      "Suivi professionnel tout au long du mois",
    ],
  },
  {
    id: "gold",
    name: "Gold",
    price: TRAINING + NUTRITION_PRICE + CONSULTATION_PRICE,
    renewalPrice: TRAINING + NUTRITION_PRICE,
    custom: false,
    tagline: "L’entraînement et la nutrition, ensemble.",
    priceNote: "Premier mois, consultation incluse. Renouvellement : 230 000 FCFA par mois.",
    features: [
      "Tout le pack Standard : consultation et 12 séances",
      "Programme d’entraînement individualisé",
      "Bilan nutritionnel personnalisé",
      "Plan nutritionnel adapté à vos objectifs, votre condition physique et votre mode de vie",
      "Conseils détaillés : quoi manger, composition des repas, choix des aliments",
      "Recommandations nutritionnelles au quotidien",
      "Suivi nutritionnel et ajustements selon vos progrès",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: 300000,
    renewalPrice: null,
    custom: true,
    tagline: "L’accompagnement le plus complet, repas compris.",
    priceNote: "Tarif personnalisé défini après évaluation par les cofondateurs.",
    features: [
      "Consultation initiale et bilan physique personnalisé",
      "12 séances d’entraînement personnel",
      "Programme d’entraînement individualisé",
      "Plan nutritionnel complet et personnalisé",
      "Repas personnalisés, cuisinés selon vos besoins nutritionnels",
      "Livraison des repas chaque jour, du lundi au vendredi",
      "Suivi nutritionnel, ajustements et suivi de votre progression",
    ],
  },
];

/** 3 sessions in 7 days. The consultation is added to the first payment. */
export const WEEKLY = { id: "weekly", name: "hebdomadaire", sessions: 3, days: 7, price: 40000 + CONSULTATION_PRICE, renewalPrice: 40000, custom: false } as const;

/** Every pack of the dashboard. */
export const PACK_PLANS = [...PLANS, WEEKLY];
export const isPackPlan = (v: unknown): v is PackPlan => PACK_PLANS.some((p) => p.id === v);
export const planSessions = (plan: PackPlan) => (plan === "weekly" ? WEEKLY.sessions : PLAN_SESSIONS);

/** Plans of the website. */
export const isPlan = (v: unknown): v is Plan => PLANS.some((p) => p.id === v);
export const planInfo = (plan: Plan) => PLANS.find((p) => p.id === plan)!;

/** Usual price of a pack; null when the co-founders have to set it. */
export function usualPrice(plan: PackPlan | null, sessions: number, first: boolean): number | null {
  if (!plan) return sessions * SESSION_PRICE;
  const p = plan === "weekly" ? WEEKLY : planInfo(plan);
  if (p.custom) return null;
  return first ? p.price : p.renewalPrice;
}

/** "Pack Gold", "Pack hebdomadaire" or "Pack 8 séances". */
export const planLabel = (plan: PackPlan | null, sessions: number) =>
  plan ? `Pack ${plan === "weekly" ? WEEKLY.name : planInfo(plan).name}` : sessions === 1 ? "Séance unique" : `Pack ${sessions} séances`;
