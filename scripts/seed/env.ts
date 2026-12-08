import { z } from "zod";
import { todayUtc } from "./dates";

/**
 * Seed-only environment. SUPABASE_SECRET_KEY bypasses RLS, so it is read here and nowhere else.
 * The values come from whichever env file the command loads (local or production).
 */
const SeedEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  SEED_USER_EMAIL: z.email(),
  SEED_USER_PASSWORD: z.string().min(6),
  /** Inventory snapshot date; defaults to today (UTC). */
  SEED_AS_OF: z.iso.date().optional(),
});

export type SeedEnv = z.infer<typeof SeedEnvSchema> & { asOf: string };

export function getSeedEnv(): SeedEnv {
  const result = SeedEnvSchema.safeParse(process.env);
  if (!result.success) {
    // Report which variables are wrong, never their values.
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid seed environment: ${names}`);
  }
  return { ...result.data, asOf: result.data.SEED_AS_OF ?? todayUtc() };
}
