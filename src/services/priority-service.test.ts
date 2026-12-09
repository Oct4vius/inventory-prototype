import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { createPriorityService } from "./priority-service";
import { AS_OF, testCatalogReaders } from "./test-catalog";

const overview = () => createPriorityService({ readers: testCatalogReaders(), rules: BUSINESS_RULES }).getOverview();

describe("PriorityService.getOverview", () => {
  it("ranks the products that need action by money impact", async () => {
    const result = await overview();
    expect(result.asOf).toBe(AS_OF);
    expect(result.productCount).toBe(4);
    expect(result.items.map((i) => [i.sku, i.findings.map((f) => f.ruleId)])).toEqual([
      ["EXCESS", ["excess-stock"]], // 800 excess units × $4 = $3,200
      ["STOCKOUT", ["stockout-risk"]], // 10/day × 17 days without stock × $10 = $1,700
      ["HEALTHY", ["late-supplier"]], // late PO, but stock covers the delay: $0
    ]);
  });

  it("adds up the cards from the same findings as the table", async () => {
    const { totals, items } = await overview();
    expect(totals.cashTiedUpUsd).toBe(3200);
    expect(totals.revenueAtRiskUsd).toBe(items.find((i) => i.sku === "STOCKOUT")!.impactUsd);
    expect(totals.revenueAtRiskUsd).toBeGreaterThan(0);
    expect(totals.latePurchaseOrders).toBe(1);
    expect(totals.avgDaysLate).toBe(7);
  });

  it("lists reorders due today on products that are not a money risk", async () => {
    const { ordersToPlace } = await overview();
    expect(ordersToPlace).toHaveLength(1);
    expect(ordersToPlace[0]).toMatchObject({
      sku: "REORDER",
      supplierCode: "S1",
      supplierName: "S1 Supplier",
      daysOfCover: 22.5,
      expectedArrival: "2026-12-28",
    });
    expect(ordersToPlace[0].orderQty).toBeGreaterThanOrEqual(100);
    expect(ordersToPlace[0].orderCostUsd).toBe(ordersToPlace[0].orderQty * 4);
  });

  it("gives each priority product that needs a reorder its order today, and none to the others", async () => {
    const { priorityOrders, ordersToPlace } = await overview();
    expect(Object.keys(priorityOrders)).toEqual(["STOCKOUT"]);
    expect(priorityOrders.STOCKOUT).toMatchObject({ sku: "STOCKOUT", supplierCode: expect.any(String) });
    expect(priorityOrders.STOCKOUT.orderQty).toBeGreaterThan(0);
    // A product is either a priority (with its order here) or a routine reorder, never both.
    expect(ordersToPlace.map((o) => o.sku)).not.toContain("STOCKOUT");
  });

  it("returns an empty overview when there is no data", async () => {
    const empty = await createPriorityService({
      readers: testCatalogReaders({ empty: true }),
      rules: BUSINESS_RULES,
    }).getOverview();
    expect(empty).toMatchObject({ asOf: null, productCount: 0, items: [], ordersToPlace: [] });
    expect(empty.totals.avgDaysLate).toBeNull();
  });
});
