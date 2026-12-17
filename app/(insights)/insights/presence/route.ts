import { coachForUser, getAuthUser } from "@/lib/insights/auth/dal";
import { presenceFor, recordBeat } from "@/lib/insights/services/presence";
import { beatSchema, parsed } from "@/lib/validation";

/** Signal of an open dashboard page. Answers with who is connected, for the status dots. */
export async function POST(request: Request) {
  const user = await getAuthUser();
  const coach = user ? await coachForUser(user) : null;
  if (!coach) return new Response(null, { status: 401 });
  const beat = parsed(beatSchema, await request.json().catch(() => null));
  if (!beat) return new Response(null, { status: 400 });
  await recordBeat({ id: coach.id, kind: "coach" }, beat);
  return Response.json({ states: await presenceFor(coach) }, { headers: { "Cache-Control": "private, no-store" } });
}
