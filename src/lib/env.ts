import { z } from "zod";

/**
 * Environment variables, validated with zod so a missing value fails loudly and early.
 * Only browser-safe values live here. The Supabase secret key is read only by the
 * seed script (scripts/seed), never by the app. Server-only values (the Anthropic key)
 * are added in their own getter when that feature is built.
 */

const PublicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});
export type PublicEnv = z.infer<typeof PublicEnvSchema>;

/** Read lazily (not at import time) so builds without env vars still compile. */
export function getPublicEnv(): PublicEnv {
  // Next.js inlines NEXT_PUBLIC_* only when accessed literally, so list each one.
  return PublicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}
