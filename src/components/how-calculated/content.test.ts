import { describe, expect, it } from "vitest";
import { BUSINESS_RULES, type BusinessRules } from "@/config/business-rules";
import type { PriorityRule, SupplierCostFactor } from "@/domain/contracts";
import { zScore } from "@/domain/inventory";
import { PRIORITY_RULES } from "@/domain/priority";
import { SUPPLIER_FACTORS } from "@/domain/recommendation/factors";
import { AI_RULES } from "@/config/ai";
import { buildAskSection, buildSections, orderForTopic, type Section, type SectionId } from "./content";

const build = (rules: BusinessRules = BUSINESS_RULES, priority = PRIORITY_RULES, factors = SUPPLIER_FACTORS) =>
  buildSections(rules, priority, factors);

/** All the text of one section, flattened, for "does it mention X" checks. */
function textOf(sections: Section[], id: SectionId): string {
  const section = sections.find((s) => s.id === id);
  if (!section) throw new Error(`missing section ${id}`);
  return JSON.stringify(section);
}

function withRules(change: (rules: BusinessRules) => void): BusinessRules {
  const rules = structuredClone(BUSINESS_RULES);
  change(rules);
  return rules;
}

describe("buildSections", () => {
  it("shows every priority rule with its own label and explanation", () => {
    const entries = build()
      .flatMap((s) => s.blocks)
      .flatMap((b) => (b.kind === "entries" ? b.items : []));
    for (const rule of PRIORITY_RULES) {
      expect(entries).toContainEqual({ key: rule.id, label: rule.label, explanation: rule.explanation, tone: rule.tone });
    }
  });

  it("shows every supplier cost factor with its own label and explanation", () => {
    const text = textOf(build(), "reorder");
    for (const factor of SUPPLIER_FACTORS) {
      expect(text).toContain(factor.key);
      expect(text).toContain(factor.label);
      expect(text).toContain(factor.explanation);
    }
  });

  it("picks up a rule and a factor added to the registries, with no change to the panel", () => {
    const newRule: PriorityRule = {
      id: "slow-mover",
      label: "Slow mover",
      tone: "info",
      explanation: "Test rule explanation.",
      evaluate: () => null,
    };
    const newFactor: SupplierCostFactor = {
      key: "freight",
      label: "Freight",
      explanation: "Test factor explanation.",
      costUsd: () => 0,
    };
    const sections = build(BUSINESS_RULES, [...PRIORITY_RULES, newRule], [...SUPPLIER_FACTORS, newFactor]);
    expect(textOf(sections, "priority")).toContain("Test rule explanation.");
    expect(textOf(sections, "reorder")).toContain("Test factor explanation.");
    expect(textOf(sections, "reorder")).toContain("+ freight");
  });

  it("takes the excess threshold from the rules", () => {
    expect(textOf(build(), "priority")).toContain("120 days");
    const text = textOf(build(withRules((r) => (r.excess.coverDaysThreshold = 75))), "priority");
    expect(text).toContain("d × 75");
    expect(text).toContain("75 days");
    expect(text).not.toContain("120");
  });

  it("takes the demand windows, weights and trend limits from the rules", () => {
    const rules = withRules((r) => {
      r.demand.shortWindowDays = 21;
      r.demand.shortWindowWeight = 0.7;
      r.demand.trendClamp = { min: 0.8, max: 1.25 };
    });
    const text = textOf(build(rules), "demand");
    expect(text).toContain("avg21 = units sold in the last 21 days ÷ min(21, history)");
    expect(text).toContain("0.7 × avg21 + 0.3 × avg90"); // 1 − 0.7 printed as 0.3, not 0.30000000000000004
    expect(text).toContain("0.8, 1.25)");
    expect(text).toContain("455 days"); // trend lag + long window
  });

  it("shows z for the configured service level", () => {
    const text = textOf(build(withRules((r) => (r.serviceLevel = 0.99))), "safety-stock");
    expect(text).toContain(`z = ${zScore(0.99)}`);
    expect(text).toContain("99% service level");
  });

  it("uses the review period from the rules in the reorder quantity", () => {
    const text = textOf(build(withRules((r) => (r.reviewPeriodDays = 7))), "reorder");
    expect(text).toContain("(LT + 7)");
  });

  it("produces plain data that can cross to a client component", () => {
    const sections = build();
    expect(JSON.parse(JSON.stringify(sections))).toEqual(sections);
  });
});

describe("orderForTopic", () => {
  it("opens the ranking first on the home page and the reorder section first on a product page", () => {
    const sections = build();
    expect(orderForTopic(sections, "priorities")[0].id).toBe("priority");
    expect(orderForTopic(sections, "recommendation")[0].id).toBe("reorder");
  });

  it("keeps every other section, in reading order", () => {
    const sections = build();
    const ordered = orderForTopic(sections, "recommendation");
    expect(ordered).toHaveLength(sections.length);
    expect(ordered.slice(1).map((s) => s.id)).toEqual(sections.map((s) => s.id).filter((id) => id !== "reorder"));
  });
});

describe("buildAskSection", () => {
  const tools = [{ name: "list_priorities" }, { name: "get_product" }];

  it("lists every registered tool and the limits from AI_RULES", () => {
    const text = JSON.stringify(buildAskSection(AI_RULES, tools));
    expect(text).toContain("list_priorities, get_product");
    expect(text).toContain(AI_RULES.model);
    expect(text).toContain(`${AI_RULES.rateLimit.maxQuestions} per ${AI_RULES.rateLimit.windowMinutes} minutes`);
  });

  it("opens first on the ask page", () => {
    const sections = [...build(), buildAskSection(AI_RULES, tools)];
    expect(orderForTopic(sections, "ask")[0].id).toBe("ask");
  });
});
