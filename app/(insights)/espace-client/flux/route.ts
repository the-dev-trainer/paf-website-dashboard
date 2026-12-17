import { activeClientForUser, getAuthUser } from "@/lib/insights/auth/dal";
import { threadForClient } from "@/lib/insights/services/messages";

/** New messages for an open conversation. POST: reading marks the messages as read. */
export async function POST() {
  const user = await getAuthUser();
  const client = user ? await activeClientForUser(user.id) : null;
  if (!client) return new Response(null, { status: 401 });
  return Response.json({ messages: (await threadForClient(client)) ?? [] });
}
