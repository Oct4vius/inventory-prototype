import { NextResponse, type NextRequest } from "next/server";
import { redirectKeepingSession, updateSession } from "@/lib/supabase/proxy";

/** The only page an anonymous visitor may open. */
const LOGIN_PATH = "/login";

/**
 * Runs before every matched request:
 * 1. refreshes the Supabase session cookie,
 * 2. sends anonymous visitors to /login (API calls get a 401 instead),
 * 3. sends signed-in users away from /login.
 * Pages, route handlers and server actions still check the user themselves
 * (requireUser), and RLS protects the data: this is the first line, not the only one.
 */
export async function proxy(request: NextRequest) {
  const { response, isSignedIn } = await updateSession(request);
  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === LOGIN_PATH;

  if (!isSignedIn && !isLoginPage) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    return redirectKeepingSession(request, LOGIN_PATH, response);
  }

  if (isSignedIn && isLoginPage) {
    return redirectKeepingSession(request, "/", response);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except Next.js static assets, the favicon and image files.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
