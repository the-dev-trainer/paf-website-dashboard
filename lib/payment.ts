/**
 * Mobile-money payment of consultations booked on the website.
 * The client sends the money by hand to PAYMENT_NUMBER, then a coach
 * confirms reception in the dashboard.
 */
import type { PaymentMethod } from "@/lib/insights/types";
import { consultations } from "@/lib/site";

/** Number that receives Wave and Orange Money payments. */
export const PAYMENT_NUMBER = { label: "+221 77 820 84 21", digits: "+221778208421", local: "77 820 84 21" };

export const PAYMENT_METHODS: { id: PaymentMethod; label: string; steps: string[] }[] = [
  {
    id: "wave",
    label: "Wave",
    steps: [
      "Ouvrez l’application Wave.",
      `Choisissez « Envoyer » et saisissez le ${PAYMENT_NUMBER.local}.`,
      "Envoyez le montant exact de la consultation.",
      "Copiez l’identifiant de la transaction affiché dans votre historique.",
    ],
  },
  {
    id: "orange_money",
    label: "Orange Money",
    steps: [
      "Ouvrez Orange Money (application Max it ou #144#).",
      `Choisissez « Transfert d’argent » vers le ${PAYMENT_NUMBER.local}.`,
      "Envoyez le montant exact de la consultation.",
      "Notez la référence de la transaction reçue par SMS.",
    ],
  },
];

export const isPaymentMethod = (v: string): v is PaymentMethod => v === "wave" || v === "orange_money";
export const paymentLabel = (m: PaymentMethod | null) => PAYMENT_METHODS.find((p) => p.id === m)?.label ?? "";

/** Price in FCFA of a consultation booked online, from its type (its title on the site). */
export const consultationPrice = (type: string): number | null =>
  consultations.find((c) => c.title === type)?.price ?? null;
