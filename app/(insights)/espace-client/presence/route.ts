import { activeClientForUser, getAuthUser } from "@/lib/insights/auth/dal";
import { countFeedbackToGive } from "@/lib/insights/services/queries";
import { unreadForClient } from "@/lib/insights/services/messages";
import { recordBeat } from "@/lib/insights/services/presence";
import { beatSchema, parsed } from "@/lib/validation";

/** Signal of an open client space page. The answer is only about this client. */
export async function POST(request: Request) {
  const user = await getAuthUser();
  const client = user ? await activeClientForUser(user.id) : null;
  if (!client) return new Response(null, { status: 401 });
  const beat = parsed(beatSchema, await request.json().catch(() => null));
  if (!beat) return new Response(null, { status: 400 });
  await recordBeat({ id: client.id, kind: "client" }, beat);
  const [toGive, unread] = await Promise.all([countFeedbackToGive(client.id), unreadForClient(client.id)]);
  return Response.json({ toGive, unread });
}
