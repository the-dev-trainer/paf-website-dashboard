"use server";

export type NewsletterState = { status: "idle" | "error" | "pending-setup"; message?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Newsletter sign-up.
 *
 * TODO(newsletter): send the address to the mailing provider you choose
 * (Brevo, Mailchimp, …) and return a success message. Until a provider is
 * connected nothing is stored, and the visitor is told so honestly.
 */
export async function subscribe(_prev: NewsletterState, formData: FormData): Promise<NewsletterState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!EMAIL.test(email)) {
    return { status: "error", message: "Cette adresse e-mail ne semble pas valide." };
  }
  return {
    status: "pending-setup",
    message: "Merci ! Les inscriptions ouvrent très bientôt, revenez nous voir.",
  };
}
