import { describe, expect, it } from "vitest";
import type { WeeklySales } from "./model";
import { fullWeeks } from "./weekly-sales";

const week = (weekStart: string): WeeklySales => ({ sku: "SKU-1", weekStart, retailUnits: 10, webUnits: 5 });
// Mondays: Nov 23, Nov 30, Dec 7 2026.
const weeks = [week("2026-11-23"), week("2026-11-30"), week("2026-12-07")];

describe("fullWeeks", () => {
  it("drops the current week, which is not over on asOf", () => {
    // asOf Tue Dec 8: the Dec 7 week has one day of data.
    expect(fullWeeks(weeks, "2026-01-01", "2026-12-08").map((w) => w.weekStart)).toEqual(["2026-11-23", "2026-11-30"]);
  });
  it("keeps a week that ended the day before asOf", () => {
    // asOf Mon Dec 14: the Dec 7 week (Mon to Sun Dec 13) is complete.
    expect(fullWeeks(weeks, "2026-01-01", "2026-12-14")).toHaveLength(3);
  });
  it("drops the first week when sales started mid-week", () => {
    expect(fullWeeks(weeks, "2026-11-25", "2026-12-14").map((w) => w.weekStart)).toEqual(["2026-11-30", "2026-12-07"]);
  });
  it("keeps the first week when sales started on its Monday", () => {
    expect(fullWeeks(weeks, "2026-11-23", "2026-12-14")).toHaveLength(3);
  });
  it("returns nothing for a product that never sold", () => {
    expect(fullWeeks(weeks, null, "2026-12-14")).toEqual([]);
  });
});
