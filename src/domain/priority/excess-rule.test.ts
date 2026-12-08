import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { makeContext, makePO } from "../test-helpers";
import { excessRule } from "./excess-rule";

// Default context: 10 units/day, unit cost $4. Limit: 120 days of cover.

describe("excessRule", () => {
  it("is a labelled warning", () => {
    expect(excessRule.id).toBe("excess-stock");
    expect(excessRule.label).toBe("Excess stock");
    expect(excessRule.tone).toBe("warning");
  });

  it("reports cover against the limit and the cash tied up", () => {
    expect(excessRule.evaluate(makeContext({ onHand: 2450 }), BUSINESS_RULES)).toEqual({
      impactUsd: 5000, // 1,250 excess units × $4
      impactLabel: "Cash tied up",
      summary: "245 days of cover vs a 120-day limit: 1,250 excess units.",
    });
  });

  it("mentions units still on order", () => {
    const ctx = makeContext({ onHand: 2450, openPOs: [makePO({ qty: 1200 })] });
    expect(excessRule.evaluate(ctx, BUSINESS_RULES)?.summary).toBe(
      "245 days of cover vs a 120-day limit: 1,250 excess units. 1,200 more on order.",
    );
  });

  it("calls all stock excess when there are no recent sales", () => {
    const ctx = makeContext({ onHand: 3400, demand: { dailyUnits: 0 } });
    expect(excessRule.evaluate(ctx, BUSINESS_RULES)).toEqual({
      impactUsd: 13600,
      impactLabel: "Cash tied up",
      summary: "No recent sales: all 3,400 units are excess.",
    });
  });

  it("finds nothing within the limit", () => {
    expect(excessRule.evaluate(makeContext({ onHand: 1000 }), BUSINESS_RULES)).toBeNull();
  });

  it("finds nothing for a new product", () => {
    const ctx = makeContext({ onHand: 5000, demand: { isNewProduct: true } });
    expect(excessRule.evaluate(ctx, BUSINESS_RULES)).toBeNull();
  });
});
