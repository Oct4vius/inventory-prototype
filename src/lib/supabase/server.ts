import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/lib/database.types";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * It acts as the signed-in user (publishable key + the user's JWT from cookies),
 * so every query goes through Row Level Security.
 */
export async function createClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv();
  const cookieStore = await cookies();
  // The Supabase client reads the clock (token expiry), so it must run per request,
  // never in a prerender (Cache Components). io() is a no-op during a real request.
  await io();

  return createServerClient<Database>(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components can't write cookies. That's fine: src/proxy.ts
          // refreshes the session and writes the cookies on every request.
        }
      },
    },
  });
}

export type CurrentUser = { id: string; email: string };

/**
 * The signed-in user, or null. getClaims() verifies the JWT signature, so a forged cookie is
 * rejected. For route handlers, which answer 401 instead of redirecting.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;
  return { id: claims.sub, email: claims.email ?? "" };
}

/**
 * The signed-in user, or a redirect to /login.
 * Call it close to the data: layouts, pages and server actions.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
