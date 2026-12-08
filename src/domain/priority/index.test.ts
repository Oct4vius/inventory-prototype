import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import type { PriorityRule } from "../contracts";
import { makeContext, makePO, makeProduct, makeReliability } from "../test-helpers";
import { PRIORITY_RULES, rankPriorities } from "./index";

// Default context: as_of Dec 8, 10 units/day at $10 (cost $4), 1,000 on hand: no findings.

function product(sku: string) {
  return makeProduct({ sku, name: `Product ${sku}` });
}

/** Stock-out with revenue at risk = $1,900 (130 on hand, next PO Jan 9). */
const stockout1900 = (sku: string) =>
  makeContext({
    product: product(sku),
    onHand: 130,
    openPOs: [makePO({ expectedAt: "2027-01-09" })],
  });

/** Excess with cash tied up = $1,900 (1,675 on hand − 1,200 for 120 days = 475 × $4). */
const excess1900 = (sku: string) => makeContext({ product: product(sku), onHand: 1675 });

describe("PRIORITY_RULES", () => {
  it("registers the three reasons in order", () => {
    expect(PRIORITY_RULES.map((rule) => rule.id)).toEqual(["stockout-risk", "excess-stock", "late-supplier"]);
  });
});

describe("rankPriorities", () => {
  it("leaves out products with no findings", () => {
    expect(rankPriorities([makeContext()], BUSINESS_RULES)).toEqual([]);
  });

  it("builds an item with the product facts and its findings", () => {
    const [item] = rankPriorities([stockout1900("SKU-1")], BUSINESS_RULES);
    expect(item).toMatchObject({
      sku: "SKU-1",
      name: "Product SKU-1",
      category: "Home",
      onHand: 130,
      daysOfCover: 13,
      impactUsd: 1900,
    });
    expect(item.findings.map((f) => f.ruleId)).toEqual(["stockout-risk"]);
    expect(item.findings[0]).toMatchObject({ label: "Stock-out risk", tone: "critical" });
  });

  it("takes the max impact of two findings, not the sum", () => {
    // Late PO from Acme, stock runs out before it lands: stock-out and late supplier share the same $300.
    const ctx = makeContext({
      onHand: 30,
      openPOs: [makePO({ expectedAt: "2026-11-29" })],
      reliability: { ACME: makeReliability({ avgDaysLate: 6.4 }) },
    });
    const [item] = rankPriorities([ctx], BUSINESS_RULES);
    expect(item.findings.map((f) => [f.ruleId, f.impactUsd])).toEqual([
      ["stockout-risk", 300],
      ["late-supplier", 300],
    ]);
    expect(item.impactUsd).toBe(300);
  });

  it("sorts a product's findings by impact, highest first", () => {
    // Excess ($5,000 tied up) plus a late PO that stock easily covers ($0).
    const ctx = makeContext({ onHand: 2450, openPOs: [makePO({ expectedAt: "2026-12-01" })] });
    const [item] = rankPriorities([ctx], BUSINESS_RULES);
    expect(item.findings.map((f) => f.ruleId)).toEqual(["excess-stock", "late-supplier"]);
    expect(item.impactUsd).toBe(5000);
  });

  it("ranks products by impact, highest first", () => {
    const small = makeContext({ product: product("SMALL"), onHand: 1300 }); // excess 100 × $4 = $400
    const big = makeContext({ product: product("BIG"), onHand: 2450 }); // excess $5,000
    const mid = stockout1900("MID");
    const ranked = rankPriorities([small, big, mid], BUSINESS_RULES);
    expect(ranked.map((item) => [item.sku, item.impactUsd])).toEqual([
      ["BIG", 5000],
      ["MID", 1900],
      ["SMALL", 400],
    ]);
  });

  it("breaks an impact tie by severity: critical before warning", () => {
    const ranked = rankPriorities([excess1900("AAA"), stockout1900("ZZZ")], BUSINESS_RULES);
    expect(ranked.map((item) => item.sku)).toEqual(["ZZZ", "AAA"]);
  });

  it("breaks an impact and severity tie by SKU", () => {
    const ranked = rankPriorities([excess1900("SKU-B"), excess1900("SKU-A")], BUSINESS_RULES);
    expect(ranked.map((item) => item.sku)).toEqual(["SKU-A", "SKU-B"]);
  });

  it("reports null days of cover for a product with no demand", () => {
    const ctx = makeContext({ onHand: 500, demand: { dailyUnits: 0 } });
    const [item] = rankPriorities([ctx], BUSINESS_RULES);
    expect(item.daysOfCover).toBeNull();
    expect(item.findings.map((f) => f.ruleId)).toEqual(["excess-stock"]);
  });

  it("accepts new rules without changing the ranking code (open/closed)", () => {
    const watchRule: PriorityRule = {
      id: "watch",
      label: "Watch",
      tone: "info",
      explanation: "Test rule.",
      evaluate: () => ({ impactUsd: 10, impactLabel: "Test", summary: "Watch this." }),
    };
    const [item] = rankPriorities([makeContext()], BUSINESS_RULES, [...PRIORITY_RULES, watchRule]);
    expect(item.findings).toEqual([
      { ruleId: "watch", label: "Watch", tone: "info", impactUsd: 10, impactLabel: "Test", summary: "Watch this." },
    ]);
  });

  it("returns an empty list for no products", () => {
    expect(rankPriorities([], BUSINESS_RULES)).toEqual([]);
  });
});
