import "server-only";
import { ServiceError } from "@/lib/insights/services/errors";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const REFERENCE_USED = "Cette référence de transaction a déjà été utilisée pour un autre paiement.";

/** For the e-book, programme and consultation forms: one reference pays one thing. */
export async function assertReferenceFree(method: string, reference: string, selfId: string | null) {
  const { error } = await supabaseAdmin().rpc("check_reference", { p_method: method, p_reference: reference, p_self: selfId });
  if (!error) return;
  if (error.message.includes("paf:reference_used")) throw new ServiceError(REFERENCE_USED);
  // Migration not run yet: these forms worked without this check.
  console.warn("[finance] reference check skipped:", error.message);
}
