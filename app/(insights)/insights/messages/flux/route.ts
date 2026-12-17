import { coachForUser, getAuthUser } from "@/lib/insights/auth/dal";
import { listConversations, threadForAdmin } from "@/lib/insights/services/messages";
import { parsed, zId } from "@/lib/validation";
import { z } from "zod";

const input = z.object({ clientId: zId.nullable() });

/** New messages for the admins' Messages page. POST: reading marks the messages as read. */
export async function POST(request: Request) {
  const user = await getAuthUser();
  const coach = user ? await coachForUser(user) : null;
  if (!coach?.isAdmin) return new Response(null, { status: 401 });
  const data = parsed(input, await request.json().catch(() => null));
  if (!data) return new Response(null, { status: 400 });
  const messages = data.clientId ? await threadForAdmin(coach, data.clientId) : null;
  return Response.json({ messages: messages ?? [], conversations: (await listConversations(coach)) ?? [] });
}
