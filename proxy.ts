import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionSecret, verifyToken } from "@/lib/insights/auth/token";

/**
 * Optimistic route protection for PAF Insights.
 * Real authorization happens again in every page and Server Action
 * (lib/insights/auth/dal.ts); this only avoids rendering for visitors
 * who are obviously not signed in.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await verifyToken(request.cookies.get(SESSION_COOKIE)?.value, sessionSecret());

  if (pathname.startsWith("/insights") && !session) {
    const url = new URL("/connexion", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (pathname === "/connexion" && session) {
    return NextResponse.redirect(new URL("/insights", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/insights/:path*", "/connexion"],
};
