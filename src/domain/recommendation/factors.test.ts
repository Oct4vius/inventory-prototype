import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import type { SupplierOptionDraft } from "../contracts";
import { makeContext, makeProduct, makeReliability } from "../test-helpers";
import { lostMarginFactor, purchaseCostFactor, SUPPLIER_FACTORS } from "./factors";

const draft: SupplierOptionDraft = {
  supplierCode: "ACME",
  unitCost: 3.5,
  moq: 100,
  leadTimeDays: 30,
  orderQty: 400,
  orderCostUsd: 1400,
  comparisonQty: 600,
  expectedArrival: "2027-01-07",
  reliability: makeReliability(),
  unitsShortBeforeArrival: 50,
  revenueAtRiskUsd: 500,
};

describe("SUPPLIER_FACTORS", () => {
  it("registers purchase cost and lost margin", () => {
    expect(SUPPLIER_FACTORS.map((factor) => factor.key)).toEqual(["purchase-cost", "lost-margin"]);
    expect(SUPPLIER_FACTORS.map((factor) => factor.label)).toEqual(["Purchase cost", "Expected lost margin"]);
  });
});

describe("purchaseCostFactor", () => {
  it("is the common comparison quantity × the supplier's unit cost", () => {
    // 600 × $3.50, not the option's own order of 400 units.
    expect(purchaseCostFactor.costUsd(draft, makeContext(), BUSINESS_RULES)).toBe(2100);
  });
});

describe("lostMarginFactor", () => {
  it("is units short × (price − standard cost)", () => {
    // 50 × ($10 − $4)
    expect(lostMarginFactor.costUsd(draft, makeContext(), BUSINESS_RULES)).toBe(300);
  });
  it("is 0 when nothing is short", () => {
    expect(lostMarginFactor.costUsd({ ...draft, unitsShortBeforeArrival: 0 }, makeContext(), BUSINESS_RULES)).toBe(0);
  });
  it("never goes negative for a product sold below cost", () => {
    const ctx = makeContext({ product: makeProduct({ unitPrice: 3, unitCost: 4 }) });
    expect(lostMarginFactor.costUsd(draft, ctx, BUSINESS_RULES)).toBe(0);
  });
});
