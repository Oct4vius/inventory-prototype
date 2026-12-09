import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import type { DemandStats, SupplierPoStats } from "./model";
import { assembleProductContexts, type ProductContextInputs } from "./product-context";
import { AS_OF, makeOption, makePO, makeProduct } from "./test-helpers";

const stats = (sku: string, overrides: Partial<DemandStats> = {}): DemandStats => ({
  sku,
  units28d: 280,
  units90d: 900,
  units90dYearAgo: 900,
  units365d: 3650,
  webUnits365d: 1000,
  dailySd90d: 2,
  firstSaleDate: "2025-01-01",
  ...overrides,
});

const supplier = (code: string, overrides: Partial<SupplierPoStats> = {}): SupplierPoStats => ({
  code,
  name: `${code} Inc`,
  country: "US",
  paymentTermsDays: 30,
  receivedCount: 20,
  onTimeCount: 18,
  avgDaysLate: 1,
  delaySdDays: 2,
  openCount: 0,
  openLateCount: 0,
  ...overrides,
});

function inputs(overrides: Partial<ProductContextInputs> = {}): ProductContextInputs {
  return {
    asOf: AS_OF,
    products: [makeProduct({ sku: "A" }), makeProduct({ sku: "B" })],
    demandStats: [stats("A"), stats("B")],
    positions: [
      { sku: "A", onHand: 500, asOf: AS_OF },
      { sku: "B", onHand: 20, asOf: AS_OF },
    ],
    options: [makeOption({ sku: "A", supplierCode: "S1" }), makeOption({ sku: "B", supplierCode: "S2" }), makeOption({ sku: "B", supplierCode: "S1" })],
    openPOs: [makePO({ sku: "B", poNumber: "PO-9", supplierCode: "S2" })],
    supplierStats: [supplier("S1"), supplier("S2", { receivedCount: 2 })],
    ...overrides,
  };
}

describe("assembleProductContexts", () => {
  it("builds one context per product, in the products' order, with its own rows only", () => {
    const [a, b] = assembleProductContexts(inputs(), BUSINESS_RULES);
    expect(a.product.sku).toBe("A");
    expect(a.position.onHand).toBe(500);
    expect(a.options.map((o) => o.supplierCode)).toEqual(["S1"]);
    expect(a.openPOs).toEqual([]);
    expect(b.options.map((o) => o.supplierCode)).toEqual(["S2", "S1"]);
    expect(b.openPOs.map((po) => po.poNumber)).toEqual(["PO-9"]);
    expect(b.asOf).toBe(AS_OF);
  });

  it("estimates demand with the real domain function", () => {
    const [a] = assembleProductContexts(inputs(), BUSINESS_RULES);
    // 0.6 * 280/28 + 0.4 * 900/90 = 10, flat year over year.
    expect(a.demand.dailyUnits).toBeCloseTo(10);
    expect(a.demand.trendFactor).toBe(1);
  });

  it("derives reliability and names from the supplier stats, with defaults for thin history", () => {
    const [a] = assembleProductContexts(inputs(), BUSINESS_RULES);
    expect(a.reliability.S1).toMatchObject({ onTimeRate: 0.9, isDefault: false, basedOnPOs: 20 });
    expect(a.reliability.S2).toMatchObject({ isDefault: true, basedOnPOs: 2 });
    expect(a.supplierNames).toEqual({ S1: "S1 Inc", S2: "S2 Inc" });
  });

  it("treats a product with no sales row as never sold and one with no inventory row as 0 on hand", () => {
    const [, b] = assembleProductContexts(inputs({ demandStats: [stats("A")], positions: [] }), BUSINESS_RULES);
    expect(b.demand).toMatchObject({ dailyUnits: 0, historyDays: 0, isNewProduct: true });
    expect(b.position).toEqual({ sku: "B", onHand: 0, asOf: AS_OF });
  });

  it("returns nothing for no products", () => {
    expect(assembleProductContexts(inputs({ products: [] }), BUSINESS_RULES)).toEqual([]);
  });
});
