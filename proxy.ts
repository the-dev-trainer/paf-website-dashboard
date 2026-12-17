import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions } from "@/lib/supabase/env";

const COACH_LOGIN = "/connexion";
const CLIENT_LOGIN = "/espace-client/connexion";
const MEMBER_LOGIN = "/mon-programme/connexion";
const COLLABORATOR_LOGIN = "/espace-collaborateur/connexion";

/**
 * Refreshes the Supabase session cookie on every protected request, then
 * routes visitors optimistically. Real authorization happens again in every
 * page and Server Action (lib/insights/auth/dal.ts).
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next(); // pages show the configuration error

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet) {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Verifies the token and refreshes it when needed. Do not put code between
  // createServerClient and this call.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const role = (claims?.app_metadata as { role?: string } | undefined)?.role;
  const { pathname, search } = request.nextUrl;

  const go = (path: string, params?: Record<string, string>) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = "";
    for (const [k, v] of Object.entries(params ?? {})) target.searchParams.set(k, v);
    const redirect = NextResponse.redirect(target);
    // Keep any refreshed session cookie.
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  };

  if (pathname.startsWith("/espace-client")) {
    if (pathname === CLIENT_LOGIN) return role === "client" ? go("/espace-client") : response;
    return claims ? response : go(CLIENT_LOGIN);
  }

  // Online programme members.
  if (pathname.startsWith("/mon-programme")) {
    if (pathname === MEMBER_LOGIN) return role === "member" ? go("/mon-programme") : response;
    return claims ? response : go(MEMBER_LOGIN);
  }

  if (pathname.startsWith("/espace-collaborateur")) {
    if (pathname === COLLABORATOR_LOGIN) return role === "collaborator" ? go("/espace-collaborateur") : response;
    return claims ? response : go(COLLABORATOR_LOGIN);
  }

  if (pathname.startsWith("/insights") && !claims) return go(COACH_LOGIN, { next: pathname + search });
  if (pathname === COACH_LOGIN && role === "coach") return go("/insights");
  return response;
}

export const config = {
  matcher: [
    "/insights/:path*",
    "/connexion",
    "/espace-client",
    "/espace-client/:path*",
    "/mon-programme",
    "/mon-programme/:path*",
    "/espace-collaborateur",
    "/espace-collaborateur/:path*",
  ],
};
