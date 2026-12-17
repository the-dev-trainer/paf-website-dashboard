import { NextResponse } from "next/server";
import { receiptLink } from "@/lib/finance/service";
import { requireCoach } from "@/lib/insights/auth/dal";
import { isValid, zId } from "@/lib/validation";

/** Opens the receipt of an expense (admins only) through a link valid for one minute. */
export async function GET(_req: Request, { params }: RouteContext<"/insights/budget/justificatif/[id]">) {
  const coach = await requireCoach();
  const { id } = await params;
  const url = coach.isAdmin && isValid(zId, id) ? await receiptLink(coach, id) : null;
  return url ? NextResponse.redirect(url) : new NextResponse("Justificatif introuvable.", { status: 404 });
}
