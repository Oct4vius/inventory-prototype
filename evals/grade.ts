import type { AskResult } from "@/ai/contracts";

/**
 * Grading of the golden questions. Pure, so it is unit-tested without calling the model.
 * Expected values come from the same services the app uses (evals/golden.ts); here we only
 * check that the answer states them, used the right tools and never broke the rules.
 */

/** A required mention: one string, or a list of alternatives (any one is enough). Case-insensitive. */
export type Mention = string | readonly string[];

export type Expectation = {
  /** "any": either status is fine (used for prompt-injection cases). */
  status: AskResult["status"] | "any";
  /** At least one of these tools must have been called. */
  toolsAnyOf?: readonly string[];
  mentions?: readonly Mention[];
  /** Figures the answer must state (any common rounding: $937,766 / $937.8K / $0.94M). */
  amounts?: readonly number[];
  /** Text the answer must not contain (case-insensitive). */
  mustNotMention?: readonly string[];
  /** Most model turns allowed: each turn is a round trip, so this bounds how long the answer takes. */
  maxTurns?: number;
};

export type EvalCase = { id: string; question: string; expect: Expectation };

export type Check = { label: string; pass: boolean; detail?: string };
export type Grade = { pass: boolean; checks: Check[] };

const SUFFIX: Record<string, number> = { k: 1_000, m: 1_000_000, b: 1_000_000_000 };

/** A number read from text, with the tolerance its rounding implies. */
export type Amount = { value: number; tolerance: number };

/**
 * Every number in a text, e.g. "$937,766" → 937766 (±0.5), "$1.5M" → 1500000 (±50000),
 * "2,692 units" → 2692 (±0.5). Percentages and dates are read as plain numbers too; extra
 * numbers never fail a check, only missing ones do.
 */
export function amountsIn(text: string): Amount[] {
  const pattern = /\$?\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?([kKmMbB])?(?![a-zA-Z])/g;
  const found: Amount[] = [];
  for (const match of text.matchAll(pattern)) {
    const [, whole, decimals = "", suffix] = match;
    const multiplier = suffix ? SUFFIX[suffix.toLowerCase()] : 1;
    // Integer arithmetic ("524.2K" = 5242 × 1000 / 10), so no floating-point drift.
    const scale = 10 ** decimals.length;
    const value = (Number(`${whole.replaceAll(",", "")}${decimals}`) * multiplier) / scale;
    // Half of the last shown digit: "1.5M" is anything from 1.45M to 1.55M.
    const tolerance = (0.5 * multiplier) / scale;
    found.push({ value, tolerance });
  }
  return found;
}

/** A rounded figure may be off by its rounding, but never by more than this share of the value. */
const MAX_ROUNDING_SHARE = 0.05;

/**
 * True when the text states `expected` at some rounding: "$1.5M" states 1,521,034, but "$1M"
 * (off by a third) does not.
 */
export function mentionsAmount(text: string, expected: number): boolean {
  const maxOff = Math.max(0.5, Math.abs(expected) * MAX_ROUNDING_SHARE);
  return amountsIn(text).some(({ value, tolerance }) => {
    const off = Math.abs(value - expected);
    return off <= Math.max(tolerance, 0.5) && off <= maxOff;
  });
}

function includesText(text: string, needle: string): boolean {
  return text.toLowerCase().includes(needle.toLowerCase());
}

export function gradeCase(evalCase: EvalCase, result: AskResult): Grade {
  const { expect } = evalCase;
  // The whole visible answer: the lead-in and the numbered list under it.
  const text = [result.answer, ...result.items].join("\n");
  const called = new Set(result.toolCalls.map((call) => call.name));
  const checks: Check[] = [];

  if (expect.status !== "any") {
    checks.push({
      label: `status is ${expect.status}`,
      pass: result.status === expect.status,
      detail: `got ${result.status}`,
    });
  }
  if (expect.toolsAnyOf) {
    checks.push({
      label: `called one of ${expect.toolsAnyOf.join(", ")}`,
      pass: expect.toolsAnyOf.some((tool) => called.has(tool)),
      detail: `called ${[...called].join(", ") || "nothing"}`,
    });
  }
  for (const mention of expect.mentions ?? []) {
    const options = typeof mention === "string" ? [mention] : mention;
    checks.push({ label: `mentions ${options.join(" or ")}`, pass: options.some((o) => includesText(text, o)) });
  }
  for (const amount of expect.amounts ?? []) {
    checks.push({ label: `states ${amount}`, pass: mentionsAmount(text, amount) });
  }
  for (const banned of expect.mustNotMention ?? []) {
    checks.push({ label: `does not say "${banned}"`, pass: !includesText(text, banned) });
  }
  if (expect.maxTurns !== undefined) {
    checks.push({
      label: `answers within ${expect.maxTurns} model turns`,
      pass: result.usage.modelTurns <= expect.maxTurns,
      detail: `took ${result.usage.modelTurns}`,
    });
  }
  // Core rule: a failed tool call must never be the only source of an answered figure.
  if (result.status === "answered" && result.toolCalls.length === 0) {
    checks.push({ label: "an answered question used at least one tool", pass: false });
  }

  return { pass: checks.every((check) => check.pass), checks };
}
