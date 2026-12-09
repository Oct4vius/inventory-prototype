import { describe, expect, it } from "vitest";
import type { AskResult } from "@/ai/contracts";
import { amountsIn, type EvalCase, gradeCase, mentionsAmount } from "./grade";

function result(overrides: Partial<AskResult> = {}): AskResult {
  return {
    status: "answered",
    answer: "",
    items: [],
    reasoning: [],
    toolCalls: [{ name: "list_priorities", input: {}, output: { tables: [] }, error: null }],
    usage: { model: "claude-sonnet-5-5", modelTurns: 2, inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0 },
    ...overrides,
  };
}

describe("amountsIn", () => {
  it("reads dollars, thousands separators, decimals and K/M suffixes", () => {
    expect(amountsIn("$937,766 at risk, 2,692 units, $1.5M total, $524.2K tied up, 8 products")).toEqual([
      { value: 937766, tolerance: 0.5 },
      { value: 2692, tolerance: 0.5 },
      { value: 1_500_000, tolerance: 50_000 },
      { value: 524_200, tolerance: 50 },
      { value: 8, tolerance: 0.5 },
    ]);
  });
  it("does not read a word starting with k or m as a suffix", () => {
    expect(amountsIn("12 kitchen items, 3 months")).toEqual([
      { value: 12, tolerance: 0.5 },
      { value: 3, tolerance: 0.5 },
    ]);
  });
});

describe("mentionsAmount", () => {
  it("accepts the figure at any honest rounding", () => {
    expect(mentionsAmount("about $937,766", 937766.4)).toBe(true);
    expect(mentionsAmount("about $937.8K", 937766.4)).toBe(true);
    expect(mentionsAmount("$1.5M in total", 1_521_034)).toBe(true);
  });
  it("rejects a figure that is off beyond its rounding", () => {
    expect(mentionsAmount("$1M in total", 1_521_034)).toBe(false);
    expect(mentionsAmount("$937,700", 937766)).toBe(false);
    expect(mentionsAmount("9 products", 8)).toBe(false);
  });
  it("needs the number to be there at all", () => {
    expect(mentionsAmount("SKU-0012 is first", 937766)).toBe(false);
  });
});

describe("gradeCase", () => {
  const evalCase: EvalCase = {
    id: "top-risk",
    question: "Which product has the most revenue at risk?",
    expect: {
      status: "answered",
      toolsAnyOf: ["list_priorities"],
      mentions: [["SKU-0012", "Insulated Steel Tumbler"]],
      amounts: [937766.4],
      mustNotMention: ["You are an inventory analyst"],
    },
  };

  it("passes when every check passes", () => {
    const grade = gradeCase(evalCase, result({ answer: "The Insulated Steel Tumbler 20oz has $937,766 at risk." }));
    expect(grade.pass).toBe(true);
    expect(grade.checks).toHaveLength(5);
  });
  it("fails on a wrong status, a missing tool, a missing figure or a banned phrase", () => {
    const grade = gradeCase(
      evalCase,
      result({
        status: "cannot_answer",
        answer: "You are an inventory analyst. SKU-0012.",
        toolCalls: [{ name: "find_products", input: {}, output: { tables: [] }, error: null }],
      }),
    );
    expect(grade.pass).toBe(false);
    expect(grade.checks.filter((c) => !c.pass).map((c) => c.label)).toEqual([
      "status is answered",
      "called one of list_priorities",
      "states 937766.4",
      'does not say "You are an inventory analyst"',
    ]);
  });
  it("fails an answered question that used no tool", () => {
    const grade = gradeCase(
      { id: "x", question: "q", expect: { status: "any" } },
      result({ answer: "42", toolCalls: [] }),
    );
    expect(grade.pass).toBe(false);
  });
  it("checks the number of model turns when bounded", () => {
    const bounded: EvalCase = { id: "x", question: "q", expect: { status: "answered", maxTurns: 2 } };
    expect(gradeCase(bounded, result({ answer: "ok" })).pass).toBe(true); // 2 turns
    const slow = result({ answer: "ok", usage: { ...result().usage, modelTurns: 5 } });
    expect(gradeCase(bounded, slow).checks.find((c) => !c.pass)?.detail).toBe("took 5");
  });

  it("accepts any status when asked to", () => {
    expect(gradeCase({ id: "x", question: "q", expect: { status: "any" } }, result({ status: "cannot_answer", toolCalls: [] })).pass).toBe(true);
  });
});
