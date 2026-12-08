import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { excessStock } from "./excess";
import { makeContext } from "./test-helpers";

// Default context: 10 units/day, unit cost $4. Limit: 120 days of cover.

describe("excessStock", () => {
  it("counts the units above 120 days of cover and the cash they tie up", () => {
    // 2,450 on hand = 245 days. Needed for 120 days: 1,200. Excess 1,250 × $4 = $5,000.
    expect(excessStock(makeContext({ onHand: 2450 }), BUSINESS_RULES)).toEqual({
      coverDays: 245,
      excessUnits: 1250,
      cashTiedUpUsd: 5000,
    });
  });

  it("is null at exactly the limit", () => {
    expect(excessStock(makeContext({ onHand: 1200 }), BUSINESS_RULES)).toBeNull();
  });

  it("is null below the limit", () => {
    expect(excessStock(makeContext({ onHand: 500 }), BUSINESS_RULES)).toBeNull();
  });

  it("rounds excess units down", () => {
    // 10.0625 × 120 = 1,207.5 needed; 2,000 − 1,207.5 = 792.5 -> 792.
    const ctx = makeContext({ onHand: 2000, demand: { dailyUnits: 10.0625 } });
    expect(excessStock(ctx, BUSINESS_RULES)?.excessUnits).toBe(792);
  });

  it("treats all stock as excess when there is no demand", () => {
    const ctx = makeContext({ onHand: 500, demand: { dailyUnits: 0 } });
    expect(excessStock(ctx, BUSINESS_RULES)).toEqual({
      coverDays: null,
      excessUnits: 500,
      cashTiedUpUsd: 2000,
    });
  });

  it("is null with no demand and no stock", () => {
    const ctx = makeContext({ onHand: 0, demand: { dailyUnits: 0 } });
    expect(excessStock(ctx, BUSINESS_RULES)).toBeNull();
  });

  it("never flags a new product (launch stock is normal)", () => {
    const ctx = makeContext({ onHand: 5000, demand: { dailyUnits: 2, isNewProduct: true } });
    expect(excessStock(ctx, BUSINESS_RULES)).toBeNull();
  });

  it("reads the limit from the rules", () => {
    const rules = { ...BUSINESS_RULES, excess: { coverDaysThreshold: 60 } };
    expect(excessStock(makeContext({ onHand: 1000 }), rules)?.excessUnits).toBe(400);
  });
});
