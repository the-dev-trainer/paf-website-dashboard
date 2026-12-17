import "server-only";
import { collaboratorByUserId } from "@/lib/collaborators/service";
import { repo } from "@/lib/insights/data";
import { memberByUserId } from "@/lib/programmes/service";

/**
 * The four kinds of accounts each have their own login page:
 *   coach   /connexion                 (PAF Insights)
 *   client  /espace-client/connexion   (clients of the centre)
 *   member  /mon-programme/connexion   (online programmes)
 *   collaborator  /espace-collaborateur/connexion  (bring clients with a promo code)
 * When someone signs in at the wrong one, we tell them which one is theirs.
 */
export type AccountKind = "coach" | "client" | "member" | "collaborator";

export async function accountKind(userId: string): Promise<AccountKind | null> {
  if (await repo.coaches.findByUserId(userId)) return "coach";
  if (await repo.clients.findByUserId(userId)) return "client";
  try {
    if (await memberByUserId(userId)) return "member";
  } catch {
    /* programmes not set up yet */
  }
  try {
    if (await collaboratorByUserId(userId)) return "collaborator";
  } catch {
    /* collaborators not set up yet */
  }
  return null;
}

const WRONG_DOOR: Record<AccountKind, string> = {
  coach: "Ce compte est un compte coach : connectez-vous depuis « Espace coach ».",
  client: "Ce compte est un compte client du centre : connectez-vous depuis « Espace client ».",
  member: "Ce compte est un compte de cours en ligne : connectez-vous depuis « Cours en ligne ».",
  collaborator: "Ce compte est un compte collaborateur : connectez-vous depuis « Espace collaborateur ».",
};

/** Message for an account that exists but belongs to another login page (null if none). */
export async function wrongDoorMessage(userId: string, here: AccountKind): Promise<string | null> {
  const kind = await accountKind(userId);
  return kind && kind !== here ? WRONG_DOOR[kind] : null;
}
