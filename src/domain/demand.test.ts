import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { addDays } from "./dates";
import { estimateDemand } from "./demand";
import type { DemandStats } from "./model";

const AS_OF = "2026-12-08";

function stats(overrides: Partial<DemandStats> = {}): DemandStats {
  return {
    sku: "SKU-1",
    units28d: 280, // 10 / day
    units90d: 720, // 8 / day
    units90dYearAgo: 720, // same as a year ago: flat trend
    units365d: 2900,
    webUnits365d: 900,
    dailySd90d: 3,
    firstSaleDate: "2025-01-01",
    ...overrides,
  };
}

describe("estimateDemand", () => {
  it("blends the 28- and 90-day averages 60/40 with a flat trend", () => {
    const d = estimateDemand(stats(), AS_OF, BUSINESS_RULES);
    // 0.6 * 10 + 0.4 * 8 = 9.2
    expect(d.dailyUnits).toBeCloseTo(9.2);
    expect(d.trendFactor).toBe(1);
    expect(d.dailySd).toBe(3);
    expect(d.isNewProduct).toBe(false);
  });

  it("applies the trend factor: 720 / 600 = 1.2", () => {
    const d = estimateDemand(stats({ units90dYearAgo: 600 }), AS_OF, BUSINESS_RULES);
    expect(d.trendFactor).toBeCloseTo(1.2);
    expect(d.dailyUnits).toBeCloseTo(9.2 * 1.2);
  });

  it("clamps a strong growth trend to 1.3", () => {
    const d = estimateDemand(stats({ units90dYearAgo: 360 }), AS_OF, BUSINESS_RULES);
    expect(d.trendFactor).toBe(1.3);
    expect(d.dailyUnits).toBeCloseTo(9.2 * 1.3);
  });

  it("clamps a steep decline to 0.7", () => {
    const d = estimateDemand(stats({ units90dYearAgo: 1440 }), AS_OF, BUSINESS_RULES);
    expect(d.trendFactor).toBe(0.7);
  });

  it("does not mistake a seasonal peak for growth", () => {
    // December: the last 90 days sold twice the 90 days before them (Q4 peak),
    // but the same as the same 90 days last year. Year over year, the trend is flat.
    const d = estimateDemand(
      stats({ units28d: 560, units90d: 1440, units90dYearAgo: 1440 }),
      AS_OF,
      BUSINESS_RULES,
    );
    expect(d.trendFactor).toBe(1);
    // 0.6 * 20 + 0.4 * 16 = 18.4: the forecast follows the season through the recent averages.
    expect(d.dailyUnits).toBeCloseTo(18.4);
  });

  it("ignores the trend with under 455 days of history (one year + 90 days)", () => {
    const d = estimateDemand(
      stats({ firstSaleDate: addDays(AS_OF, -454), units90dYearAgo: 100 }),
      AS_OF,
      BUSINESS_RULES,
    );
    expect(d.historyDays).toBe(454);
    expect(d.trendFactor).toBe(1);
  });

  it("uses the trend from exactly 455 days of history", () => {
    const d = estimateDemand(
      stats({ firstSaleDate: addDays(AS_OF, -455), units90dYearAgo: 600 }),
      AS_OF,
      BUSINESS_RULES,
    );
    expect(d.trendFactor).toBeCloseTo(1.2);
  });

  it("ignores the trend when there were no sales in the same 90 days a year ago", () => {
    const d = estimateDemand(stats({ units90dYearAgo: 0 }), AS_OF, BUSINESS_RULES);
    expect(d.trendFactor).toBe(1);
  });

  it("averages a new product over the days it has existed", () => {
    // 14 days of history: 70 units -> 5 / day in both windows.
    const d = estimateDemand(
      stats({ firstSaleDate: addDays(AS_OF, -14), units28d: 70, units90d: 70, units90dYearAgo: 0 }),
      AS_OF,
      BUSINESS_RULES,
    );
    expect(d.historyDays).toBe(14);
    expect(d.dailyUnits).toBeCloseTo(5);
    expect(d.isNewProduct).toBe(true);
  });

  it("is not new from 28 days of history", () => {
    const d = estimateDemand(stats({ firstSaleDate: addDays(AS_OF, -28) }), AS_OF, BUSINESS_RULES);
    expect(d.isNewProduct).toBe(false);
  });

  it("returns zero demand for a product that never sold", () => {
    const d = estimateDemand(
      stats({ firstSaleDate: null, units28d: 0, units90d: 0, units90dYearAgo: 0, dailySd90d: 0 }),
      AS_OF,
      BUSINESS_RULES,
    );
    expect(d).toEqual({
      dailyUnits: 0,
      dailySd: 0,
      trendFactor: 1,
      historyDays: 0,
      isNewProduct: true,
    });
  });

  it("returns zero demand for an old product with no recent sales", () => {
    const d = estimateDemand(
      stats({ units28d: 0, units90d: 0, units90dYearAgo: 300 }),
      AS_OF,
      BUSINESS_RULES,
    );
    expect(d.dailyUnits).toBe(0);
    expect(d.isNewProduct).toBe(false);
  });

  it("reads the trend lag from the rules", () => {
    // With a 90-day lag the same stats need only 180 days of history.
    const rules = { ...BUSINESS_RULES, demand: { ...BUSINESS_RULES.demand, trendLagDays: 90 } };
    const d = estimateDemand(
      stats({ firstSaleDate: addDays(AS_OF, -180), units90dYearAgo: 600 }),
      AS_OF,
      rules,
    );
    expect(d.trendFactor).toBeCloseTo(1.2);
  });

  it("reads the window weights from the rules", () => {
    const rules = { ...BUSINESS_RULES, demand: { ...BUSINESS_RULES.demand, shortWindowWeight: 1 } };
    expect(estimateDemand(stats(), AS_OF, rules).dailyUnits).toBeCloseTo(10);
  });
});
