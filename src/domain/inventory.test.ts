import { describe, expect, it } from "vitest";
import { daysOfCover, reorderPoint, safetyStock, unitsOnOrder, zScore } from "./inventory";
import { makePO } from "./test-helpers";

describe("daysOfCover", () => {
  it("divides units by daily demand", () => {
    expect(daysOfCover(130, 10)).toBe(13);
  });
  it("is 0 with no stock", () => {
    expect(daysOfCover(0, 10)).toBe(0);
  });
  it("is null with no demand", () => {
    expect(daysOfCover(500, 0)).toBeNull();
  });
});

describe("zScore", () => {
  it("looks up the table", () => {
    expect(zScore(0.95)).toBe(1.6449);
    expect(zScore(0.99)).toBe(2.3263);
  });
  it("throws for an unsupported service level", () => {
    expect(() => zScore(0.93)).toThrow(/Unsupported service level/);
  });
});

describe("safetyStock", () => {
  it("combines demand and lead-time variability and rounds up", () => {
    // 30·3² + 10²·2² = 270 + 400 = 670; √670 = 25.884; × 1.6449 = 42.58 -> 43
    expect(
      safetyStock({ dailyUnits: 10, dailySd: 3, leadTimeDays: 30, leadTimeSdDays: 2, z: 1.6449 }),
    ).toBe(43);
  });
  it("uses only demand variability when lead time is certain", () => {
    // √(25·4²) = 20; × 1.6449 = 32.9 -> 33
    expect(
      safetyStock({ dailyUnits: 10, dailySd: 4, leadTimeDays: 25, leadTimeSdDays: 0, z: 1.6449 }),
    ).toBe(33);
  });
  it("is 0 with no demand and no variability", () => {
    expect(
      safetyStock({ dailyUnits: 0, dailySd: 0, leadTimeDays: 30, leadTimeSdDays: 3, z: 1.6449 }),
    ).toBe(0);
  });
});

describe("reorderPoint", () => {
  it("is lead-time demand plus safety stock", () => {
    expect(reorderPoint({ dailyUnits: 10, leadTimeDays: 30, safetyStock: 43 })).toBe(343);
  });
});

describe("unitsOnOrder", () => {
  it("sums open PO quantities", () => {
    expect(unitsOnOrder([makePO({ qty: 500 }), makePO({ poNumber: "PO-2", qty: 250 })])).toBe(750);
  });
  it("is 0 with no open POs", () => {
    expect(unitsOnOrder([])).toBe(0);
  });
});
