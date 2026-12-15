import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** "member": online programme member (lib/programmes). */
export type Role = "coach" | "client" | "member";

/**
 * Stores the role in the user's app_metadata. It travels in the signed JWT,
 * so the proxy can route a signed-in visitor without a database query.
 * app_metadata can only be written with the secret key, never by the user.
 */
export async function setRole(userId: string, role: Role) {
  const { error } = await supabaseAdmin().auth.admin.updateUserById(userId, { app_metadata: { role } });
  if (error) throw new Error(`Supabase: ${error.message}`);
}
