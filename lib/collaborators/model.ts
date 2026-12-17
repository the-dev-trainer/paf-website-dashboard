/**
 * The collaboration, in one place for the texts. The database applies the same
 * amounts (20261218150000_collaborators.sql): change both together.
 */

/** Earned per new client, once their payment is verified (FCFA). */
export const COMMISSION = 15_000;
/** The most a collaborator earns in one calendar month. */
export const MONTHLY_MAX = 150_000;
/** Taken off the new client's first payment. */
export const PROMO_DISCOUNT = 10_000;

/** Promo codes start with PRO-, the clients' referral codes with PAF-. */
export const isPromoCode = (code: string) => /^PRO-/i.test(code.trim());

export type CollaboratorStatus = "pending" | "active" | "blocked";
export type CollaboratorClientStatus = "pending" | "earned" | "over_limit" | "cancelled";

type Tone = "ok" | "warn" | "urgent" | "neutral";
export const COLLABORATOR_STATUS: Record<CollaboratorStatus, { label: string; tone: Tone }> = {
  pending: { label: "À valider", tone: "warn" },
  active: { label: "Actif", tone: "ok" },
  blocked: { label: "Désactivé", tone: "neutral" },
};
export const CLIENT_STATUS: Record<CollaboratorClientStatus, { label: string; tone: Tone }> = {
  pending: { label: "Paiement en attente", tone: "warn" },
  earned: { label: "Commission gagnée", tone: "ok" },
  over_limit: { label: "Maximum du mois atteint", tone: "neutral" },
  cancelled: { label: "Annulé", tone: "neutral" },
};
