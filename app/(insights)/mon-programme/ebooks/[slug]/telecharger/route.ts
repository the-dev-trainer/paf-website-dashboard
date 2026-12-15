import { ebookDownloadUrl } from "@/lib/ebooks/service";
import { requireMember } from "@/lib/programmes/service";

/**
 * "Télécharger mon E-book". The PDF is in a private bucket: this route checks
 * on the server that the signed-in member's purchase of this e-book was
 * approved, then sends them to a link that works for one minute. Anyone
 * else (not signed in, not bought, not approved yet) gets nothing.
 */
export async function GET(_req: Request, ctx: RouteContext<"/mon-programme/ebooks/[slug]/telecharger">) {
  const { slug } = await ctx.params;
  const member = await requireMember();
  const url = await ebookDownloadUrl(member, slug);
  if (!url)
    return new Response("E-book introuvable, ou paiement pas encore validé.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "no-store" } });
}
