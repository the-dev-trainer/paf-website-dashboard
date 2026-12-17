import { activeClientForUser, getAuthUser } from "@/lib/insights/auth/dal";
import { recordBeat } from "@/lib/insights/services/presence";
import { beatSchema, parsed } from "@/lib/validation";

/** Signal of an open client space page. The client is told nothing about the others. */
export async function POST(request: Request) {
  const user = await getAuthUser();
  const client = user ? await activeClientForUser(user.id) : null;
  if (!client) return new Response(null, { status: 401 });
  const beat = parsed(beatSchema, await request.json().catch(() => null));
  if (!beat) return new Response(null, { status: 400 });
  await recordBeat({ id: client.id, kind: "client" }, beat);
  return new Response(null, { status: 204 });
}
