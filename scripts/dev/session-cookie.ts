/**
 * Local smoke tests of signed-in pages: signs in as the seed user against the LOCAL
 * Supabase and writes the session cookies to a curl cookie file (never printed).
 *
 *   npx tsx --env-file=.env.local scripts/dev/session-cookie.ts .cookies.txt
 *   curl -s -b .cookies.txt http://localhost:3000/
 *
 * Refuses any Supabase URL that is not localhost: it is for development only.
 */
import { writeFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";

async function main() {
  const env = z
    .object({
      NEXT_PUBLIC_SUPABASE_URL: z.url(),
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
      SEED_USER_EMAIL: z.email(),
      SEED_USER_PASSWORD: z.string().min(1),
    })
    .parse(process.env);

  const { hostname } = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
  if (!["localhost", "127.0.0.1"].includes(hostname)) {
    throw new Error("Refusing: NEXT_PUBLIC_SUPABASE_URL is not a local Supabase.");
  }

  const outFile = process.argv[2] ?? ".cookies.txt";
  const jar = new Map<string, string>();
  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value }) => jar.set(name, value)),
    },
  });

  const { error } = await supabase.auth.signInWithPassword({
    email: env.SEED_USER_EMAIL,
    password: env.SEED_USER_PASSWORD,
  });
  if (error) throw new Error(`Sign-in failed: ${error.code ?? error.status}`);

  // Netscape cookie-file format, which curl reads with -b.
  const lines = [...jar].map(([name, value]) => ["localhost", "FALSE", "/", "FALSE", "0", name, value].join("\t"));
  writeFileSync(outFile, ["# Netscape HTTP Cookie File", ...lines].join("\n") + "\n");
  console.log(`Wrote ${jar.size} session cookie(s) to ${outFile}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Failed");
  process.exit(1);
});
