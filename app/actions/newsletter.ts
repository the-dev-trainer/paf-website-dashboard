"use server";

import { newsletterSchema } from "@/lib/validation";
import { allowIp, TOO_MANY } from "@/lib/security/rate-limit";

export type NewsletterState = { status: "idle" | "error" | "pending-setup"; message?: string };

/**
 * Newsletter sign-up.
 *
 * TODO(newsletter): send the address to the mailing provider you choose
 * (Brevo, Mailchimp, …) and return a success message. Until a provider is
 * connected nothing is stored, and the visitor is told so honestly.
 */
export async function subscribe(_prev: NewsletterState, formData: FormData): Promise<NewsletterState> {
  const input = newsletterSchema.safeParse({ email: formData.get("email") ?? "" });
  if (!input.success) return { status: "error", message: input.error.issues[0].message };
  if (!(await allowIp("newsletter"))) return { status: "error", message: TOO_MANY };
  return {
    status: "pending-setup",
    message: "Merci ! Les inscriptions ouvrent très bientôt, revenez nous voir.",
  };
}
