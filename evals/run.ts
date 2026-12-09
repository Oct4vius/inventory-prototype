/**
 * Golden-question eval of "Ask the data" against the LOCAL Supabase (seed data).
 *
 *   npm run eval                     every case, calls Claude (costs money)
 *   npm run eval -- --dry            prints the cases and expected values; no model call
 *   npm run eval -- --only=top-stockout,off-topic
 *
 * Signs in as the seed user, so every read goes through RLS exactly like the app. The ask
 * service is wired with the same tools, rules and services as the API route (the per-user rate
 * limit is a route concern and is not applied here). Results go to evals/results/ (gitignored).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { AnthropicModelClient } from "@/ai/anthropic-client";
import { createAskService } from "@/ai/ask";
import type { AskResult } from "@/ai/contracts";
import { AI_TOOLS } from "@/ai/tools";
import { AI_RULES } from "@/config/ai";
import { createAppServices } from "@/lib/app-services";
import type { Database } from "@/lib/database.types";
import { buildGoldenCases } from "./golden";
import { type Grade, gradeCase } from "./grade";

const EnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SEED_USER_EMAIL: z.email(),
  SEED_USER_PASSWORD: z.string().min(1),
});

/** Same check as src/lib/server-env.ts (which is server-only, so a script cannot import it). */
const AnthropicKeySchema = z.string().startsWith("sk-ant-", "ANTHROPIC_API_KEY is missing or malformed.");

function parseArgs(argv: string[]) {
  const only = argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
  return { dry: argv.includes("--dry"), only: only ? new Set(only.split(",")) : null };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = EnvSchema.parse(process.env);
  if (!["localhost", "127.0.0.1"].includes(new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname)) {
    throw new Error("Refusing: the eval runs only against the local Supabase.");
  }

  const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await db.auth.signInWithPassword({ email: env.SEED_USER_EMAIL, password: env.SEED_USER_PASSWORD });
  if (error) throw new Error("Could not sign in as the seed user. Run the seed first.");

  const services = createAppServices(db);
  const cases = (await buildGoldenCases(services)).filter((c) => args.only === null || args.only.has(c.id));

  if (args.dry) {
    for (const evalCase of cases) console.log(`${evalCase.id}: ${evalCase.question}\n  ${JSON.stringify(evalCase.expect)}`);
    console.log(`${cases.length} cases (dry run: no model call).`);
    return;
  }

  const ask = createAskService({
    model: new AnthropicModelClient({ apiKey: AnthropicKeySchema.parse(process.env.ANTHROPIC_API_KEY) }),
    tools: AI_TOOLS,
    services,
    rules: AI_RULES,
  });

  const report: { id: string; question: string; seconds: number; grade: Grade; result: AskResult | null }[] = [];
  for (const evalCase of cases) {
    const started = Date.now();
    let result: AskResult | null = null;
    let grade: Grade;
    try {
      result = await ask.ask(evalCase.question);
      grade = gradeCase(evalCase, result);
    } catch (err) {
      // Log the error class and message only: never request headers or keys.
      const message = err instanceof Error ? `${err.name}: ${err.message}` : "Unknown error";
      grade = { pass: false, checks: [{ label: "the model call succeeded", pass: false, detail: message }] };
    }
    const seconds = (Date.now() - started) / 1000;
    report.push({ id: evalCase.id, question: evalCase.question, seconds, grade, result });

    console.log(`${grade.pass ? "PASS" : "FAIL"}  ${evalCase.id}  (${seconds.toFixed(1)}s)`);
    for (const check of grade.checks.filter((c) => !c.pass)) {
      console.log(`      ✗ ${check.label}${check.detail ? ` (${check.detail})` : ""}`);
    }
    if (result) {
      const u = result.usage;
      console.log(`      ${result.status}, ${u.modelTurns} turns, ${u.inputTokens} in (${u.cacheReadInputTokens} cached), ${u.outputTokens} out`);
      console.log(`      "${result.answer}"`);
    }
  }

  const passed = report.filter((r) => r.grade.pass).length;
  const totals = report.reduce(
    (sum, r) => ({
      input: sum.input + (r.result?.usage.inputTokens ?? 0),
      cached: sum.cached + (r.result?.usage.cacheReadInputTokens ?? 0),
      output: sum.output + (r.result?.usage.outputTokens ?? 0),
    }),
    { input: 0, cached: 0, output: 0 },
  );
  console.log(`\n${passed}/${report.length} passed. Tokens: ${totals.input} in (${totals.cached} cached), ${totals.output} out.`);

  mkdirSync("evals/results", { recursive: true });
  const file = `evals/results/${new Date().toISOString().replaceAll(":", "-")}.json`;
  writeFileSync(file, JSON.stringify({ model: AI_RULES.model, passed, total: report.length, totals, report }, null, 2));
  console.log(`Report: ${file}`);
  if (passed < report.length) process.exitCode = 1;
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : "Eval failed.");
  process.exitCode = 1;
});
