import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { createProductService } from "./product-service";
import { AS_OF, testCatalogReaders } from "./test-catalog";

const service = () => createProductService({ readers: testCatalogReaders(), rules: BUSINESS_RULES });

describe("ProductService.getDetail", () => {
  it("returns null for an unknown SKU", async () => {
    expect(await service().getDetail("NOPE")).toBeNull();
  });

  it("returns null when there is no data", async () => {
    const empty = createProductService({ readers: testCatalogReaders({ empty: true }), rules: BUSINESS_RULES });
    expect(await empty.getDetail("STOCKOUT")).toBeNull();
  });

  it("explains a product at risk of running out", async () => {
    const detail = (await service().getDetail("STOCKOUT"))!;
    expect(detail.asOf).toBe(AS_OF);
    expect(detail.onHand).toBe(30);
    expect(detail.daysOfCover).toBeCloseTo(3);
    expect(detail.demand.dailyUnits).toBeCloseTo(10);
    expect(detail.projection.gapDays).toBeGreaterThan(0);
    expect(detail.findings.map((f) => f.ruleId)).toEqual(["stockout-risk"]);
    expect(detail.recommendation.needsReorder).toBe(true);
    expect(detail.recommendation.chosen?.supplierCode).toBe("S1");
    expect(detail.excess).toBeNull();
  });

  it("classifies by revenue across the whole catalog", async () => {
    // Four products with the same revenue: shares before each are 0, 25, 50, 75% -> all A.
    const detail = (await service().getDetail("EXCESS"))!;
    expect(detail.abcClass).toBe("A");
    expect(detail.excess).toMatchObject({ excessUnits: 800, cashTiedUpUsd: 3200 });
    expect(detail.demandStats?.units365d).toBe(3650);
    expect(detail.webShare).toBeCloseTo(1000 / 3650);
    expect(detail.trendChange).toBe(0);
  });

  it("shows open POs with their supplier, estimated arrival and days late", async () => {
    const detail = (await service().getDetail("HEALTHY"))!;
    expect(detail.openPOs).toEqual([
      expect.objectContaining({ poNumber: "PO-1", supplierName: "S1 Supplier", estimatedArrival: AS_OF, daysLate: 7 }),
    ]);
    expect(detail.weeklySales.map((w) => w.weekStart)).toEqual(["2026-11-23", "2026-11-30"]);
    expect(detail.supplierNames).toEqual({ S1: "S1 Supplier" });
  });
});
