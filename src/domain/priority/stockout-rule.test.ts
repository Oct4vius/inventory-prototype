import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { makeContext, makeOption, makePO } from "../test-helpers";
import { stockoutRule } from "./stockout-rule";

// Default context: as_of Dec 8, 10 units/day at $10.

describe("stockoutRule", () => {
  it("is critical and labelled", () => {
    expect(stockoutRule.id).toBe("stockout-risk");
    expect(stockoutRule.label).toBe("Stock-out risk");
    expect(stockoutRule.tone).toBe("critical");
  });

  it("names the PO that arrives next and the days without stock", () => {
    const ctx = makeContext({
      onHand: 130,
      openPOs: [makePO({ poNumber: "PO-10234", expectedAt: "2027-01-09" })],
    });
    expect(stockoutRule.evaluate(ctx, BUSINESS_RULES)).toEqual({
      impactUsd: 1900, // 19 days × 10 units × $10
      impactLabel: "Revenue at risk",
      summary:
        "Runs out Dec 21 (13 days of cover). Next delivery Jan 9 (PO-10234 from Acme Corp): 19 days without stock.",
    });
  });

  it("uses an order placed today when there is no open PO", () => {
    const ctx = makeContext({ onHand: 130, options: [makeOption({ supplierCode: "BETA", leadTimeDays: 30 })] });
    expect(stockoutRule.evaluate(ctx, BUSINESS_RULES)?.summary).toBe(
      "Runs out Dec 21 (13 days of cover). Next delivery if ordered today: Jan 7 (Beta Ltd): 17 days without stock.",
    );
  });

  it("assumes one review period when there is no PO and no supplier", () => {
    const finding = stockoutRule.evaluate(makeContext({ onHand: 130, options: [] }), BUSINESS_RULES);
    expect(finding?.impactUsd).toBe(1400);
    expect(finding?.summary).toBe(
      "Runs out Dec 21 (13 days of cover). No open PO and no supplier on file: assumes 14 days without stock.",
    );
  });

  it("says so when the product is already out of stock", () => {
    const ctx = makeContext({ onHand: 0, openPOs: [makePO({ expectedAt: "2026-12-09" })] });
    expect(stockoutRule.evaluate(ctx, BUSINESS_RULES)).toEqual({
      impactUsd: 100,
      impactLabel: "Revenue at risk",
      summary: "Out of stock now. Next delivery Dec 9 (PO-1 from Acme Corp): 1 day without stock.",
    });
  });

  it("finds nothing when stock lasts until the next delivery", () => {
    // 1,000 units last 100 days; an order today from Acme arrives in 20.
    expect(stockoutRule.evaluate(makeContext(), BUSINESS_RULES)).toBeNull();
  });

  it("finds nothing with no demand", () => {
    const ctx = makeContext({ onHand: 0, demand: { dailyUnits: 0 } });
    expect(stockoutRule.evaluate(ctx, BUSINESS_RULES)).toBeNull();
  });
});
