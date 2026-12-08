import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";

/**
 * Refreshes the Supabase session for one request (pattern from the Supabase SSR docs).
 * Returns the response that carries any refreshed auth cookies, and whether the
 * request has a valid session. src/proxy.ts decides what to do with it.
 */
export async function updateSession(request: NextRequest) {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // 1. Give the refreshed token to the Server Components of this request.
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        // 2. Give it to the browser, with no-cache headers so a CDN never stores a session.
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // No code between createServerClient and getClaims: getClaims refreshes an
  // expiring token and verifies the JWT signature.
  const { data } = await supabase.auth.getClaims();

  return { response, isSignedIn: Boolean(data?.claims) };
}

/** A redirect that keeps the refreshed auth cookies and no-cache headers, so the user is not signed out. */
export function redirectKeepingSession(request: NextRequest, pathname: string, session: NextResponse) {
  const redirect = NextResponse.redirect(new URL(pathname, request.url));
  session.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  ["cache-control", "expires", "pragma"].forEach((key) => {
    const value = session.headers.get(key);
    if (value) redirect.headers.set(key, value);
  });
  return redirect;
}
