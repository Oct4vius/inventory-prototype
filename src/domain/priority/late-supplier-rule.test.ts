import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { makeContext, makePO, makeReliability } from "../test-helpers";
import { lateSupplierRule } from "./late-supplier-rule";

// Default context: as_of Dec 8, 10 units/day at $10.
const acmeLate = makeReliability({ onTimeRate: 0.48, avgDaysLate: 6.4 });

describe("lateSupplierRule", () => {
  it("is a labelled warning", () => {
    expect(lateSupplierRule.id).toBe("late-supplier");
    expect(lateSupplierRule.label).toBe("Late supplier");
    expect(lateSupplierRule.tone).toBe("warning");
  });

  it("names the late PO and uses the product's revenue at risk as impact", () => {
    // 30 units run out Dec 11; the PO (Nov 29 + 6 days delay from today) lands Dec 14: 3 days × 10 × $10.
    const ctx = makeContext({
      onHand: 30,
      openPOs: [makePO({ poNumber: "PO-10234", expectedAt: "2026-11-29" })],
      reliability: { ACME: acmeLate },
    });
    expect(lateSupplierRule.evaluate(ctx, BUSINESS_RULES)).toEqual({
      impactUsd: 300,
      impactLabel: "Revenue at risk",
      summary: "PO-10234 from Acme Corp is 9 days late (expected Nov 29); on time 48% of the time.",
    });
  });

  it("says when current stock covers the delay", () => {
    const ctx = makeContext({
      onHand: 1000,
      openPOs: [makePO({ poNumber: "PO-10234", expectedAt: "2026-11-29" })],
      reliability: { ACME: acmeLate },
    });
    const finding = lateSupplierRule.evaluate(ctx, BUSINESS_RULES);
    expect(finding?.impactUsd).toBe(0);
    expect(finding?.summary).toBe(
      "PO-10234 from Acme Corp is 9 days late (expected Nov 29); on time 48% of the time. Current stock covers the delay.",
    );
  });

  it("does not quote an on-time rate for a supplier with no history", () => {
    const ctx = makeContext({ openPOs: [makePO({ supplierCode: "BETA", expectedAt: "2026-12-07" })] });
    expect(lateSupplierRule.evaluate(ctx, BUSINESS_RULES)?.summary).toBe(
      "PO-1 from Beta Ltd is 1 day late (expected Dec 7); not enough delivery history to rate it. Current stock covers the delay.",
    );
  });

  it("reports the most late PO", () => {
    const ctx = makeContext({
      openPOs: [
        makePO({ poNumber: "PO-A", expectedAt: "2026-12-05" }),
        makePO({ poNumber: "PO-B", expectedAt: "2026-11-20" }),
      ],
      reliability: { ACME: acmeLate },
    });
    expect(lateSupplierRule.evaluate(ctx, BUSINESS_RULES)?.summary).toMatch(/^PO-B from Acme Corp is 18 days late/);
  });

  it("finds nothing when no PO is late", () => {
    const ctx = makeContext({ openPOs: [makePO({ expectedAt: "2026-12-20" })] });
    expect(lateSupplierRule.evaluate(ctx, BUSINESS_RULES)).toBeNull();
  });
});
