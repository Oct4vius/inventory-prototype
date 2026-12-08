import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { makeContext, makeOption, makePO, makeReliability } from "../test-helpers";
import { purchaseCostFactor } from "./factors";
import { recommendReorder } from "./index";

// Default context: as_of Dec 8, 10 units/day (σ 0) at $10, standard cost $4 (margin $6).
// Suppliers with no history use the defaults: 0 days late, σ lead time 3 days.
// Safety stock with defaults: ceil(1.6449 × √(10² × 3²)) = ceil(49.35) = 50.

describe("recommendReorder", () => {
  it("picks the faster supplier when the cheapest one arrives too late", () => {
    // Acme: $3/unit, 60 days. Beta: $3.50/unit, 10 days. Both have an MOQ of 1,000.
    const ctx = makeContext({
      onHand: 100,
      options: [
        makeOption({ supplierCode: "ACME", unitCost: 3, leadTimeDays: 60, moq: 1000 }),
        makeOption({ supplierCode: "BETA", unitCost: 3.5, leadTimeDays: 10, moq: 1000 }),
      ],
    });
    const rec = recommendReorder(ctx, BUSINESS_RULES);

    // Beta: qty 10 × 24 + 50 − 100 = 190 -> MOQ 1,000 × $3.50 = $3,500. Lands Dec 18: 100 on hand covers 10 days.
    // Acme: 1,000 × $3 = $3,000, but lands Feb 6: 600 − 100 = 500 units short × $6 = $3,000 lost margin.
    expect(rec.options.map((o) => [o.supplierCode, o.orderCostUsd, o.unitsShortBeforeArrival, o.totalCostUsd])).toEqual([
      ["BETA", 3500, 0, 3500],
      ["ACME", 3000, 500, 6000],
    ]);
    expect(rec.chosen?.supplierCode).toBe("BETA");
    expect(rec.chosen?.expectedArrival).toBe("2026-12-18");
    expect(rec.options[1].expectedArrival).toBe("2027-02-06");
    expect(rec.options[1].revenueAtRiskUsd).toBe(5000);
    expect(rec.options[1].costs).toEqual([
      { factorKey: "purchase-cost", label: "Purchase cost", usd: 3000 },
      { factorKey: "lost-margin", label: "Expected lost margin", usd: 3000 },
    ]);
    expect(rec.safetyStock).toBe(50);
    expect(rec.reorderPoint).toBe(150); // 10 × 10 + 50
    expect(rec.needsReorder).toBe(true);
    expect(rec.reasoning).toEqual([
      "Reorder now: 100 units on hand and on order, below the reorder point of 150.",
      "Order 1,000 units from Beta Ltd ($3,500): 240 units of demand over 24 days (10-day lead time + 14-day review) + 50 safety stock − 100 on hand − 0 on order. Rounded up from 190 to the minimum order of 1,000.",
      "Acme Corp is $500 cheaper for the same quantity but arrives 50 days later, costing ~$3,000 more in lost margin.",
      "Beta Ltd has too little delivery history (0 received POs): assuming 85% on time with ±3 days lead-time variability.",
    ]);
  });

  it("uses the supplier's history: delay, variability and open POs", () => {
    // Acme: quoted 30 days + 6.4 late -> 36 days. σd 3, σLT 2:
    // SS = ceil(1.6449 × √(36 × 9 + 100 × 4)) = ceil(1.6449 × 26.91) = ceil(44.26) = 45. ROP = 360 + 45 = 405.
    // Open PO of 100 lands Dec 26 (Dec 20 + 6), before the new order (Jan 13).
    // qty = 10 × 50 + 45 − 200 − 100 = 245. Short = 360 − (200 + 100) = 60 units.
    const ctx = makeContext({
      onHand: 200,
      demand: { dailySd: 3 },
      openPOs: [makePO({ qty: 100, expectedAt: "2026-12-20" })],
      options: [makeOption({ supplierCode: "ACME", leadTimeDays: 30, moq: 100 })],
      reliability: { ACME: makeReliability({ avgDaysLate: 6.4, leadTimeSdDays: 2 }) },
    });
    const rec = recommendReorder(ctx, BUSINESS_RULES);
    expect(rec.onOrder).toBe(100);
    expect(rec.safetyStock).toBe(45);
    expect(rec.reorderPoint).toBe(405);
    expect(rec.needsReorder).toBe(true);
    expect(rec.chosen).toMatchObject({
      leadTimeDays: 30, // quoted; the delay is in expectedArrival
      expectedArrival: "2027-01-13",
      orderQty: 245,
      orderCostUsd: 980,
      unitsShortBeforeArrival: 60,
      revenueAtRiskUsd: 600,
      totalCostUsd: 980 + 360,
    });
    expect(rec.reasoning).toEqual([
      "Reorder now: 300 units on hand and on order, below the reorder point of 405.",
      "Order 245 units from Acme Corp ($980): 500 units of demand over 50 days (36-day lead time incl. 6 days usual delay + 14-day review) + 45 safety stock − 200 on hand − 100 on order.",
    ]);
  });

  it("prices every supplier on the same quantity, so a bigger order does not look dearer", () => {
    // Same MOQ (100). Beta: 10 days -> orders 10 × 24 + 50 − 100 = 190. Acme: 60 days -> 10 × 74 + 50 − 100 = 690.
    // Both are priced on 690 units: Beta 690 × $3.50 = $2,415; Acme 690 × $3 = $2,070 (cheaper, as its price is).
    // Acme still loses: 500 units short × $6 = $3,000 lost margin -> $5,070 vs $2,415.
    const ctx = makeContext({
      onHand: 100,
      options: [
        makeOption({ supplierCode: "ACME", unitCost: 3, leadTimeDays: 60, moq: 100 }),
        makeOption({ supplierCode: "BETA", unitCost: 3.5, leadTimeDays: 10, moq: 100 }),
      ],
    });
    const rec = recommendReorder(ctx, BUSINESS_RULES);
    expect(rec.options.map((o) => [o.supplierCode, o.orderQty, o.comparisonQty, o.orderCostUsd, o.totalCostUsd])).toEqual([
      ["BETA", 190, 690, 665, 2415],
      ["ACME", 690, 690, 2070, 5070],
    ]);
    expect(rec.reasoning[2]).toBe(
      "Acme Corp is $345 cheaper for the same quantity but arrives 50 days later, costing ~$3,000 more in lost margin.",
    );
  });

  it("does not count an open PO that lands after the new order", () => {
    const ctx = makeContext({
      onHand: 100,
      openPOs: [makePO({ qty: 500, expectedAt: "2027-02-01" })],
      options: [makeOption({ leadTimeDays: 20 })],
    });
    // Lands Dec 28: 200 units of demand − 100 on hand = 100 short (the PO arrives later).
    expect(recommendReorder(ctx, BUSINESS_RULES).chosen?.unitsShortBeforeArrival).toBe(100);
  });

  it("explains the trade-off of a dearer, faster supplier that does not pay off", () => {
    // Acme $3, 10 days: 50 on hand, 100 needed -> 50 short × $6 = $300; total $3,300.
    // Beta $4, 5 days: nothing short; total $4,000.
    const ctx = makeContext({
      onHand: 50,
      options: [
        makeOption({ supplierCode: "ACME", unitCost: 3, leadTimeDays: 10, moq: 1000 }),
        makeOption({ supplierCode: "BETA", unitCost: 4, leadTimeDays: 5, moq: 1000 }),
      ],
      reliability: { ACME: makeReliability(), BETA: makeReliability({ supplierCode: "BETA" }) },
    });
    const rec = recommendReorder(ctx, BUSINESS_RULES);
    expect(rec.chosen?.supplierCode).toBe("ACME");
    expect(rec.reasoning[2]).toBe(
      "Beta Ltd costs $1,000 more for the same quantity and arrives 5 days sooner, saving only ~$300 in lost margin.",
    );
  });

  it("says when no reorder is needed yet", () => {
    // 1,000 on hand; ROP with Acme (20 days) = 200 + 50 = 250. qty = 340 + 50 − 1,000 < 0 -> 0.
    const rec = recommendReorder(makeContext(), BUSINESS_RULES);
    expect(rec.needsReorder).toBe(false);
    expect(rec.chosen?.orderQty).toBe(0);
    expect(rec.chosen?.totalCostUsd).toBe(0);
    expect(rec.reasoning.slice(0, 2)).toEqual([
      "Not needed yet: 1,000 units on hand and on order, above the reorder point of 250.",
      "No order needed from Acme Corp: on hand and on order already cover 34 days of demand plus safety stock.",
    ]);
  });

  it("gives the quantity to order today when above the reorder point but below the target", () => {
    // 300 on hand > ROP 250, but qty = 340 + 50 − 300 = 90 -> MOQ 100.
    const rec = recommendReorder(makeContext({ onHand: 300 }), BUSINESS_RULES);
    expect(rec.needsReorder).toBe(false);
    expect(rec.chosen?.orderQty).toBe(100);
    expect(rec.reasoning[1]).toBe(
      "If ordered today: 100 units from Acme Corp ($400): 340 units of demand over 34 days (20-day lead time + 14-day review) + 50 safety stock − 300 on hand − 0 on order. Rounded up from 90 to the minimum order of 100.",
    );
  });

  it("flags a reorder exactly at the reorder point", () => {
    const rec = recommendReorder(makeContext({ onHand: 250 }), BUSINESS_RULES);
    expect(rec.needsReorder).toBe(true);
    expect(rec.reasoning[0]).toBe("Reorder now: 250 units on hand and on order, at the reorder point of 250.");
  });

  it("orders for a product with no stock", () => {
    // qty = 340 + 50 − 0 = 390; 200 units short before the order lands.
    const rec = recommendReorder(makeContext({ onHand: 0 }), BUSINESS_RULES);
    expect(rec.needsReorder).toBe(true);
    expect(rec.chosen?.orderQty).toBe(390);
    expect(rec.chosen?.unitsShortBeforeArrival).toBe(200);
  });

  it("never reorders a product with no demand, even with no stock", () => {
    const rec = recommendReorder(makeContext({ onHand: 0, demand: { dailyUnits: 0 } }), BUSINESS_RULES);
    expect(rec.needsReorder).toBe(false);
    expect(rec.chosen?.orderQty).toBe(0);
    expect(rec.reasoning[0]).toBe("Not needed: no recent demand.");
  });

  it("handles a product with no supplier options", () => {
    const rec = recommendReorder(makeContext({ options: [], openPOs: [makePO({ qty: 300 })] }), BUSINESS_RULES);
    expect(rec).toEqual({
      sku: "SKU-1",
      needsReorder: false,
      safetyStock: 0,
      reorderPoint: 0,
      onOrder: 300,
      options: [],
      chosen: null,
      reasoning: ["No supplier on file for this product."],
    });
  });

  it("breaks a cost tie by the earlier arrival", () => {
    // Nothing to order: both cost $0. Beta arrives sooner.
    const ctx = makeContext({
      options: [makeOption({ supplierCode: "ACME", leadTimeDays: 20 }), makeOption({ supplierCode: "BETA", leadTimeDays: 10 })],
    });
    expect(recommendReorder(ctx, BUSINESS_RULES).options.map((o) => o.supplierCode)).toEqual(["BETA", "ACME"]);
  });

  it("scores with whatever factors it is given (open/closed)", () => {
    // With purchase cost only, the slow, cheap supplier from the first scenario wins.
    const ctx = makeContext({
      onHand: 100,
      options: [
        makeOption({ supplierCode: "ACME", unitCost: 3, leadTimeDays: 60, moq: 1000 }),
        makeOption({ supplierCode: "BETA", unitCost: 3.5, leadTimeDays: 10, moq: 1000 }),
      ],
    });
    const rec = recommendReorder(ctx, BUSINESS_RULES, [purchaseCostFactor]);
    expect(rec.chosen?.supplierCode).toBe("ACME");
    expect(rec.chosen?.costs).toEqual([{ factorKey: "purchase-cost", label: "Purchase cost", usd: 3000 }]);
  });
});
