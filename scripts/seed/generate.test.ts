import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { BUSINESS_RULES as rules } from "@/config/business-rules";
import { abcClasses, annualRevenueBySku } from "@/domain/abc";
import type { PriorityItem, ProductContext } from "@/domain/contracts";
import { addDays, daysBetween } from "@/domain/dates";
import { excessStock } from "@/domain/excess";
import { daysOfCover } from "@/domain/inventory";
import type { DemandStats } from "@/domain/model";
import { rankPriorities } from "@/domain/priority";
import { recommendReorder } from "@/domain/recommendation";
import { projectStockout } from "@/domain/stockout";
import {
  aggregateDemand,
  aggregateSupplierStats,
  buildProductContexts,
  toProduct,
} from "./aggregate";
import { LATE_SUPPLIER_CODE, LEAD_DAYS, supplierByCode } from "./catalog";
import { generate, SEED, type SeedData } from "./generate";
import { buildProductPlans } from "./products";
import { HISTORY_DAYS } from "./sales";
import { PLANTED, type ScenarioId } from "./scenarios";

/**
 * The generated rows are judged by the real src/domain functions, exactly as the app will:
 * rows -> view-like aggregates (aggregate.ts) -> ProductContext -> rankPriorities / recommendReorder.
 */

const AS_OF = "2026-12-08";
const LATER_AS_OF = "2027-03-01";

let data: SeedData;
let contexts: Map<string, ProductContext>;
let demand: Map<string, DemandStats>;
let priorities: PriorityItem[];
let aClass: Set<string>;

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const plantedIn = (...scenarios: ScenarioId[]) =>
  Object.keys(PLANTED).filter((sku) => scenarios.includes(PLANTED[sku].scenario));
const ctx = (sku: string) => contexts.get(sku)!;
const coverOf = (sku: string) => daysOfCover(ctx(sku).position.onHand, ctx(sku).demand.dailyUnits)!;

function flaggedSkus(seed: SeedData, asOf: string): string[] {
  return rankPriorities(buildProductContexts(seed, asOf, rules), rules).map((item) => item.sku);
}

beforeAll(() => {
  data = generate({ asOf: AS_OF, seed: SEED });
  contexts = new Map(buildProductContexts(data, AS_OF, rules).map((c) => [c.product.sku, c]));
  demand = aggregateDemand(data.products.map((p) => p.sku), data.salesDaily, AS_OF);
  priorities = rankPriorities([...contexts.values()], rules);
  const classes = abcClasses(annualRevenueBySku(data.products.map(toProduct), [...demand.values()]), rules);
  aClass = new Set(Object.keys(classes).filter((sku) => classes[sku] === "A"));
}, 60_000);

describe("determinism", () => {
  it("same seed and as_of give identical output", () => {
    expect(hash(generate({ asOf: AS_OF, seed: SEED }))).toBe(hash(data));
  }, 30_000);

  it("a later as_of shifts every date but keeps the counts and the PO history", () => {
    const later = generate({ asOf: LATER_AS_OF, seed: SEED });
    const shift = daysBetween(AS_OF, LATER_AS_OF);
    expect(later.products).toEqual(data.products);
    expect(later.productSuppliers).toEqual(data.productSuppliers);
    expect(later.inventory.length).toBe(data.inventory.length);
    expect(later.purchaseOrders.length).toBe(data.purchaseOrders.length);
    later.purchaseOrders.forEach((po, i) => {
      expect(po.ordered_at).toBe(addDays(data.purchaseOrders[i].ordered_at, shift));
      expect(po.status).toBe(data.purchaseOrders[i].status);
    });
    expect(later.salesDaily.every((row) => row.sale_date < LATER_AS_OF)).toBe(true);
  }, 30_000);

  it("in another season the same products are flagged", () => {
    const summer = "2027-06-15";
    expect(flaggedSkus(generate({ asOf: summer, seed: SEED }), summer).sort()).toEqual(
      priorities.map((item) => item.sku).sort(),
    );
  }, 30_000);
});

describe("catalog", () => {
  it("has 15 suppliers and 200 products SKU-0001..SKU-0200 with unique names", () => {
    expect(data.suppliers).toHaveLength(15);
    expect(data.products).toHaveLength(200);
    expect(data.products[0].sku).toBe("SKU-0001");
    expect(data.products[199].sku).toBe("SKU-0200");
    expect(new Set(data.products.map((p) => p.name)).size).toBe(200);
    expect(new Set(data.products.map((p) => p.category)).size).toBe(8);
  });

  it("prices are $8-$120 and standard cost is 35-55% of price", () => {
    for (const p of data.products) {
      expect(p.unit_price).toBeGreaterThanOrEqual(8);
      expect(p.unit_price).toBeLessThanOrEqual(120);
      expect(p.unit_cost / p.unit_price).toBeGreaterThanOrEqual(0.35);
      expect(p.unit_cost / p.unit_price).toBeLessThanOrEqual(0.555);
    }
  });

  it("every product has 1-3 supplier options with regional lead times and MOQ 50-2000", () => {
    for (const p of data.products) {
      const options = data.productSuppliers.filter((o) => o.sku === p.sku);
      expect(options.length).toBeGreaterThanOrEqual(1);
      expect(options.length).toBeLessThanOrEqual(3);
      for (const o of options) {
        const range = supplierByCode(o.supplier_code).domestic ? LEAD_DAYS.domestic : LEAD_DAYS.overseas;
        expect(o.lead_time_days).toBeGreaterThanOrEqual(range.min);
        expect(o.lead_time_days).toBeLessThanOrEqual(range.max);
        expect(o.moq).toBeGreaterThanOrEqual(50);
        expect(o.moq).toBeLessThanOrEqual(2000);
      }
    }
  });
});

describe("referential integrity", () => {
  it("every sku and supplier pair exists", () => {
    const skus = new Set(data.products.map((p) => p.sku));
    const suppliers = new Set(data.suppliers.map((s) => s.code));
    const pairs = new Set(data.productSuppliers.map((o) => `${o.sku}|${o.supplier_code}`));
    expect(pairs.size).toBe(data.productSuppliers.length);
    expect(data.productSuppliers.every((o) => skus.has(o.sku) && suppliers.has(o.supplier_code))).toBe(true);
    expect(data.salesDaily.every((row) => skus.has(row.sku))).toBe(true);
    expect(data.inventory.map((row) => row.sku).sort()).toEqual([...skus].sort());
    expect(data.purchaseOrders.every((po) => pairs.has(`${po.sku}|${po.supplier_code}`))).toBe(true);
    expect(new Set(data.purchaseOrders.map((po) => po.po_number)).size).toBe(data.purchaseOrders.length);
  });
});

describe("sales", () => {
  it("cover 548 days ending the day before as_of, with positive units only", () => {
    const dates = data.salesDaily.map((row) => row.sale_date).sort();
    expect(dates[0] >= addDays(AS_OF, -HISTORY_DAYS)).toBe(true);
    expect(dates[dates.length - 1]).toBe(addDays(AS_OF, -1));
    expect(data.salesDaily.every((row) => row.units > 0 && Number.isInteger(row.units))).toBe(true);
  });

  it("last-365-day revenue is $80M +-5%, with the top 20% of products at 75-80%", () => {
    const revenue = Object.values(annualRevenueBySku(data.products.map(toProduct), [...demand.values()])).sort((a, b) => b - a);
    const total = revenue.reduce((sum, r) => sum + r, 0);
    expect(total).toBeGreaterThan(76_000_000);
    expect(total).toBeLessThan(84_000_000);
    const top40 = revenue.slice(0, 40).reduce((sum, r) => sum + r, 0);
    expect(top40 / total).toBeGreaterThan(0.75);
    expect(top40 / total).toBeLessThan(0.8);
  });

  it("includes growing and declining products across the catalog", () => {
    const plans = buildProductPlans(SEED);
    expect(plans.filter((p) => p.demand.growthPerYear >= 0.3).length).toBeGreaterThanOrEqual(10);
    expect(plans.filter((p) => p.demand.growthPerYear <= -0.3).length).toBeGreaterThanOrEqual(10);
  });
});

describe("purchase orders", () => {
  it("received iff received_at is set; expected = ordered + quoted lead time", () => {
    const lead = new Map(data.productSuppliers.map((o) => [`${o.sku}|${o.supplier_code}`, o.lead_time_days]));
    for (const po of data.purchaseOrders) {
      expect(po.status === "received").toBe(po.received_at != null);
      expect(daysBetween(po.ordered_at, po.expected_at)).toBe(lead.get(`${po.sku}|${po.supplier_code}`));
      expect(po.ordered_at <= AS_OF).toBe(true);
      if (po.received_at) expect(po.received_at < AS_OF).toBe(true);
    }
    expect(data.purchaseOrders.filter((po) => po.status === "cancelled").length).toBeGreaterThan(0);
  });

  it("only planted POs are late; there are many open POs", () => {
    const lateSkus = data.purchaseOrders
      .filter((po) => po.status === "open" && po.expected_at < AS_OF)
      .map((po) => po.sku);
    expect(lateSkus.sort()).toEqual(
      Object.keys(PLANTED).filter((sku) => (PLANTED[sku].openPo?.expectedInDays ?? 0) < 0).sort(),
    );
    expect(data.purchaseOrders.filter((po) => po.status === "open").length).toBeGreaterThan(80);
  });

  it("every supplier has enough received POs that the app never falls back to defaults", () => {
    for (const reliability of Object.values(ctx("SKU-0001").reliability)) {
      expect(reliability.isDefault).toBe(false);
    }
  });
});

describe("priority view (real rankPriorities)", () => {
  it("flags exactly the planted products, each for its intended reason", () => {
    const intended: Record<string, string[]> = {};
    const add = (skus: string[], ruleId: string) =>
      skus.forEach((sku) => (intended[sku] = [...(intended[sku] ?? []), ruleId]));
    add(plantedIn("top-seller-stockout", "background-stockout"), "stockout-risk");
    add(plantedIn("slow-mover", "background-excess"), "excess-stock");
    add(
      Object.keys(PLANTED).filter((sku) => (PLANTED[sku].openPo?.expectedInDays ?? 0) < 0),
      "late-supplier",
    );

    const actual = Object.fromEntries(
      priorities.map((item) => [item.sku, item.findings.map((f) => f.ruleId).sort()]),
    );
    for (const sku of Object.keys(intended)) intended[sku].sort();
    expect(actual).toEqual(intended);
    expect(priorities.length).toBeGreaterThanOrEqual(15);
    expect(priorities.length).toBeLessThanOrEqual(30);
  });

  it("1. top sellers run out well before the next arrival", () => {
    const skus = plantedIn("top-seller-stockout");
    expect(skus).toHaveLength(5);
    for (const sku of skus) {
      const p = projectStockout(ctx(sku), rules);
      expect(aClass.has(sku)).toBe(true);
      expect(p.gapDays).toBeGreaterThan(5);
      expect(p.revenueAtRiskUsd).toBeGreaterThan(50_000);
    }
    expect(skus.filter((sku) => ctx(sku).openPOs.length === 0).length).toBeGreaterThanOrEqual(2);
    const latePos = ctx("SKU-0041").openPOs;
    expect(latePos.map((po) => po.supplierCode)).toEqual([LATE_SUPPLIER_CODE]);
    expect(latePos[0].expectedAt < AS_OF).toBe(true);
  });

  it("2. slow movers have over 250 days of cover and tie up several hundred thousand USD", () => {
    const skus = plantedIn("slow-mover");
    expect(skus).toHaveLength(5);
    for (const sku of skus) expect(coverOf(sku)).toBeGreaterThan(250);
    const cash = skus.reduce((sum, sku) => sum + excessStock(ctx(sku), rules)!.cashTiedUpUsd, 0);
    expect(cash).toBeGreaterThan(300_000);

    const dying = skus.filter((sku) => PLANTED[sku].collapse);
    expect(dying).toHaveLength(2);
    for (const sku of dying) {
      // Daily sales of the last 28 days vs. the same 90 days a year ago: demand collapsed recently.
      const stats = demand.get(sku)!;
      expect(stats.units28d / 28 / (stats.units90dYearAgo / 90)).toBeLessThan(0.2);
    }
  });

  it("3. the late supplier is on time about half the time and ~10 days late on average", () => {
    const stats = aggregateSupplierStats(data.suppliers, data.purchaseOrders, AS_OF).find(
      (s) => s.code === LATE_SUPPLIER_CODE,
    )!;
    expect(stats.receivedCount).toBeGreaterThanOrEqual(15);
    expect(stats.onTimeCount / stats.receivedCount).toBeGreaterThanOrEqual(0.4);
    expect(stats.onTimeCount / stats.receivedCount).toBeLessThanOrEqual(0.55);
    expect(stats.avgDaysLate).toBeGreaterThanOrEqual(8);
    expect(stats.avgDaysLate).toBeLessThanOrEqual(12);
    expect(stats.openLateCount).toBeGreaterThanOrEqual(3);

    const late = data.purchaseOrders.filter(
      (po) => po.supplier_code === LATE_SUPPLIER_CODE && po.status === "open" && po.expected_at < AS_OF,
    );
    expect(late.some((po) => aClass.has(po.sku))).toBe(true);
  });

  it("4. the recommendation picks the fast supplier over the 10% cheaper, slow one", () => {
    const sku = "SKU-0093";
    expect(aClass.has(sku)).toBe(true);
    expect(ctx(sku).openPOs).toHaveLength(0);

    const recommendation = recommendReorder(ctx(sku), rules);
    // Below the reorder point: the page says "Reorder now"...
    expect(recommendation.needsReorder).toBe(true);
    // ...but ordering from Y today arrives before the stock runs out, so it is not a stock-out risk.
    expect(priorities.some((item) => item.sku === sku)).toBe(false);
    const x = recommendation.options.find((o) => o.supplierCode === "SUP-10")!;
    const y = recommendation.options.find((o) => o.supplierCode === "SUP-01")!;
    expect(recommendation.chosen?.supplierCode).toBe("SUP-01");
    expect(x.unitCost).toBeLessThan(y.unitCost);
    expect(x.leadTimeDays).toBe(70);
    expect(y.leadTimeDays).toBe(12);
    expect(y.unitsShortBeforeArrival).toBe(0);
    // X's lost margin is several times what its lower unit cost saves on the same quantity.
    const saving = x.comparisonQty * (y.unitCost - x.unitCost);
    const lostMargin = x.costs.find((line) => line.factorKey === "lost-margin")!.usd;
    expect(lostMargin).toBeGreaterThan(3 * saving);
    // Y wins by more than twice what X's lower price saves.
    expect(x.totalCostUsd - y.totalCostUsd).toBeGreaterThan(2 * saving);
  });

  it("5. launches are new products with their first sale 10-25 days ago, not flagged", () => {
    const flagged = new Set(priorities.map((item) => item.sku));
    for (const sku of plantedIn("launch")) {
      const daysAgo = daysBetween(demand.get(sku)!.firstSaleDate!, AS_OF);
      expect(daysAgo).toBeGreaterThanOrEqual(10);
      expect(daysAgo).toBeLessThanOrEqual(25);
      expect(ctx(sku).demand.isNewProduct).toBe(true);
      expect(flagged.has(sku)).toBe(false);
    }
  });

  it("the healthy majority has 35-90 days of cover and stock arriving at least 5 days before run-out", () => {
    for (const c of contexts.values()) {
      if (PLANTED[c.product.sku]) continue;
      const cover = coverOf(c.product.sku);
      expect(cover).toBeGreaterThanOrEqual(34);
      expect(cover).toBeLessThanOrEqual(91);
      const p = projectStockout(c, rules);
      expect(daysBetween(p.nextArrivalDate!, p.stockoutDate!)).toBeGreaterThanOrEqual(5);
    }
  });
});
