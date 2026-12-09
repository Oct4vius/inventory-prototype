import { describe, expect, it } from "vitest";
import type { PriorityFinding, PriorityItem } from "@/domain/contracts";
import { filterByReason, focusFinding, parseReason, reasonOptions } from "./reasons";

function finding(ruleId: string, label: string): PriorityFinding {
  return { ruleId, label, tone: "warning", impactUsd: 100, impactLabel: "Revenue at risk", summary: "" };
}

function item(sku: string, findings: PriorityFinding[]): PriorityItem {
  return { sku, name: sku, category: "Test", onHand: 0, daysOfCover: 0, findings, impactUsd: 100 };
}

const stockout = finding("stockout-risk", "Stock-out risk");
const excess = finding("excess-stock", "Excess stock");
const late = finding("late-supplier", "Late supplier");

const ITEMS = [item("A", [stockout, late]), item("B", [excess]), item("C", [stockout])];

describe("reasonOptions", () => {
  it("lists each reason once, in order of first appearance, with its product count", () => {
    expect(reasonOptions(ITEMS)).toEqual([
      { ruleId: "stockout-risk", label: "Stock-out risk", count: 2 },
      { ruleId: "late-supplier", label: "Late supplier", count: 1 },
      { ruleId: "excess-stock", label: "Excess stock", count: 1 },
    ]);
  });

  it("is empty when nothing needs action", () => {
    expect(reasonOptions([])).toEqual([]);
  });
});

describe("parseReason", () => {
  const options = reasonOptions(ITEMS);

  it("accepts a reason present in the items", () => {
    expect(parseReason("excess-stock", options)).toBe("excess-stock");
  });

  it("treats a missing, unknown or repeated param as All", () => {
    expect(parseReason(undefined, options)).toBeNull();
    expect(parseReason("not-a-rule", options)).toBeNull();
    expect(parseReason(["excess-stock", "late-supplier"], options)).toBeNull();
  });

  it("rejects a valid rule id that flags nothing today", () => {
    expect(parseReason("excess-stock", reasonOptions([ITEMS[0]]))).toBeNull();
  });
});

describe("filterByReason", () => {
  it("keeps only the items with that reason, in ranking order", () => {
    expect(filterByReason(ITEMS, "stockout-risk").map((i) => i.sku)).toEqual(["A", "C"]);
  });

  it("returns every item for All", () => {
    expect(filterByReason(ITEMS, null)).toBe(ITEMS);
  });
});

describe("focusFinding", () => {
  const [both] = ITEMS;

  it("is the top finding when no filter is on", () => {
    expect(focusFinding(both, null)).toBe(stockout);
  });

  it("is the filtered reason's finding, even when it is not the top one", () => {
    expect(focusFinding(both, "late-supplier")).toBe(late);
  });

  it("falls back to the top finding when the item lacks the reason", () => {
    expect(focusFinding(both, "excess-stock")).toBe(stockout);
  });
});
