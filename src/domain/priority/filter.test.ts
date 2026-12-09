import { describe, expect, it } from "vitest";
import type { PriorityFinding, PriorityItem } from "../contracts";
import { filterByReason } from "./filter";

function finding(ruleId: string): PriorityFinding {
  return { ruleId, label: ruleId, tone: "warning", impactUsd: 100, impactLabel: "Revenue at risk", summary: "" };
}

function item(sku: string, ruleIds: string[]): PriorityItem {
  return { sku, name: sku, category: "Test", onHand: 0, daysOfCover: 0, findings: ruleIds.map(finding), impactUsd: 100 };
}

const ITEMS = [item("A", ["stockout-risk", "late-supplier"]), item("B", ["excess-stock"]), item("C", ["stockout-risk"])];

describe("filterByReason", () => {
  it("keeps only the items with that reason, in ranking order", () => {
    expect(filterByReason(ITEMS, "stockout-risk").map((i) => i.sku)).toEqual(["A", "C"]);
  });

  it("matches a reason that is not the item's top finding", () => {
    expect(filterByReason(ITEMS, "late-supplier").map((i) => i.sku)).toEqual(["A"]);
  });

  it("returns nothing for a reason no item has", () => {
    expect(filterByReason(ITEMS, "unknown")).toEqual([]);
  });

  it("returns every item for null (All)", () => {
    expect(filterByReason(ITEMS, null)).toBe(ITEMS);
  });
});
