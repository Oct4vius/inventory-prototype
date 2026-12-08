import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { estimatedArrival, projectStockout } from "./stockout";
import { makeContext, makeOption, makePO, makeReliability } from "./test-helpers";

// Default context: as_of Dec 8, 10 units/day at $10.

describe("estimatedArrival", () => {
  it("is the expected date for a punctual supplier", () => {
    const ctx = makeContext();
    expect(estimatedArrival(makePO({ expectedAt: "2027-01-09" }), ctx, BUSINESS_RULES)).toBe("2027-01-09");
  });

  it("adds the supplier's average delay, rounded", () => {
    const ctx = makeContext({ reliability: { ACME: makeReliability({ avgDaysLate: 6.4 }) } });
    expect(estimatedArrival(makePO({ expectedAt: "2026-12-20" }), ctx, BUSINESS_RULES)).toBe("2026-12-26");
  });

  it("counts a late PO from today, not from its past expected date", () => {
    // Expected Nov 29 (9 days ago) + 6 days of average delay -> Dec 14.
    const ctx = makeContext({ reliability: { ACME: makeReliability({ avgDaysLate: 6.4 }) } });
    expect(estimatedArrival(makePO({ expectedAt: "2026-11-29" }), ctx, BUSINESS_RULES)).toBe("2026-12-14");
  });
});

describe("projectStockout", () => {
  it("projects the gap until the next PO and the revenue at risk", () => {
    // 130 units / 10 per day -> runs out Dec 21. PO arrives Jan 9 -> 19 days without stock.
    const ctx = makeContext({
      onHand: 130,
      openPOs: [makePO({ poNumber: "PO-10234", expectedAt: "2027-01-09" })],
    });
    expect(projectStockout(ctx, BUSINESS_RULES)).toEqual({
      stockoutDate: "2026-12-21",
      nextArrivalDate: "2027-01-09",
      arrivalSource: { kind: "po", poNumber: "PO-10234", supplierCode: "ACME" },
      gapDays: 19,
      unitsShort: 190,
      revenueAtRiskUsd: 1900,
    });
  });

  it("uses the earliest of several open POs", () => {
    const ctx = makeContext({
      onHand: 130,
      openPOs: [
        makePO({ poNumber: "PO-LATER", expectedAt: "2027-02-01" }),
        makePO({ poNumber: "PO-SOONER", expectedAt: "2026-12-31" }),
      ],
    });
    const p = projectStockout(ctx, BUSINESS_RULES);
    expect(p.arrivalSource).toEqual({ kind: "po", poNumber: "PO-SOONER", supplierCode: "ACME" });
    expect(p.gapDays).toBe(10);
  });

  it("pushes a late PO by the supplier's delay", () => {
    // 30 units -> runs out Dec 11. Late PO (Nov 29) + 6 days delay from today -> Dec 14: 3 days short.
    const ctx = makeContext({
      onHand: 30,
      openPOs: [makePO({ expectedAt: "2026-11-29" })],
      reliability: { ACME: makeReliability({ avgDaysLate: 6.4 }) },
    });
    const p = projectStockout(ctx, BUSINESS_RULES);
    expect(p.nextArrivalDate).toBe("2026-12-14");
    expect(p.gapDays).toBe(3);
    expect(p.revenueAtRiskUsd).toBe(300);
  });

  it("with no open PO, orders today from the supplier with the shortest effective lead time", () => {
    // Acme: 25 days quoted + 10 late = 35. Beta: 30 days, no history (0 delay) = 30 -> Jan 7.
    const ctx = makeContext({
      onHand: 130,
      options: [
        makeOption({ supplierCode: "ACME", leadTimeDays: 25 }),
        makeOption({ supplierCode: "BETA", leadTimeDays: 30 }),
      ],
      reliability: { ACME: makeReliability({ avgDaysLate: 10 }) },
    });
    const p = projectStockout(ctx, BUSINESS_RULES);
    expect(p.arrivalSource).toEqual({ kind: "order_today", supplierCode: "BETA" });
    expect(p.nextArrivalDate).toBe("2027-01-07");
    expect(p.gapDays).toBe(17); // Dec 21 -> Jan 7
  });

  it("counts one review period without stock when there is no PO and no supplier", () => {
    const ctx = makeContext({ onHand: 130, options: [] });
    const p = projectStockout(ctx, BUSINESS_RULES);
    expect(p.nextArrivalDate).toBeNull();
    expect(p.arrivalSource).toBeNull();
    expect(p.gapDays).toBe(14);
    expect(p.unitsShort).toBe(140);
    expect(p.revenueAtRiskUsd).toBe(1400);
  });

  it("runs out today with no stock on hand", () => {
    const ctx = makeContext({ onHand: 0, openPOs: [makePO({ expectedAt: "2026-12-18" })] });
    const p = projectStockout(ctx, BUSINESS_RULES);
    expect(p.stockoutDate).toBe("2026-12-08");
    expect(p.gapDays).toBe(10);
  });

  it("has no gap when the next PO arrives before the stock runs out", () => {
    const ctx = makeContext({ onHand: 1000, openPOs: [makePO({ expectedAt: "2026-12-20" })] });
    const p = projectStockout(ctx, BUSINESS_RULES);
    expect(p.stockoutDate).toBe("2027-03-18");
    expect(p.gapDays).toBe(0);
    expect(p.revenueAtRiskUsd).toBe(0);
  });

  it("rounds the stock-out day down for fractional demand", () => {
    // 100 / 9.2 = 10.87 days -> runs out on day 10 (Dec 18).
    const ctx = makeContext({ onHand: 100, demand: { dailyUnits: 9.2 } });
    expect(projectStockout(ctx, BUSINESS_RULES).stockoutDate).toBe("2026-12-18");
  });

  it("never runs out with no demand", () => {
    const ctx = makeContext({ onHand: 0, demand: { dailyUnits: 0 }, options: [] });
    expect(projectStockout(ctx, BUSINESS_RULES)).toEqual({
      stockoutDate: null,
      nextArrivalDate: null,
      arrivalSource: null,
      gapDays: 0,
      unitsShort: 0,
      revenueAtRiskUsd: 0,
    });
  });
});
