import { getAuthUser, coachForUser } from "@/lib/insights/auth/dal";
import { getDossierView, reportPdf } from "@/lib/insights/services/dossiers";

/** The compte rendu as a PDF, for admins. `?download=1` saves it instead of opening it. */
export async function GET(request: Request, ctx: RouteContext<"/insights/consultations/[id]/compte-rendu/pdf">) {
  const user = await getAuthUser();
  const coach = user ? await coachForUser(user) : null;
  if (!coach?.isAdmin) return new Response("Accès refusé.", { status: 403 });

  const { id } = await ctx.params;
  const view = await getDossierView(id);
  if (!view?.dossier || view.dossier.status !== "completed") return new Response("Compte rendu introuvable.", { status: 404 });

  const { pdf, filename } = await reportPdf(view);
  const download = new URL(request.url).searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
