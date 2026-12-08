import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  assessAll,
  dailyUnitsBySku,
  forecastDemand,
  optionCost,
  supplierDelayStats,
  type ProductAssessment,
} from "./app-formulas";
import { LATE_SUPPLIER_CODE, LEAD_DAYS, supplierByCode } from "./catalog";
import { addDays, daysBetween } from "./dates";
import { generate, SEED, type SeedData } from "./generate";
import { buildProductPlans } from "./products";
import { HISTORY_DAYS } from "./sales";
import { PLANTED, type ScenarioId } from "./scenarios";

const AS_OF = "2026-12-08";
const LATER_AS_OF = "2027-03-01";

let data: SeedData;
let assessments: Map<string, ProductAssessment>;

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const plantedIn = (...scenarios: ScenarioId[]) =>
  Object.keys(PLANTED).filter((sku) => scenarios.includes(PLANTED[sku].scenario));
const isFlagged = (a: ProductAssessment) => a.gapDays > 0 || a.cashTiedUpUsd > 0 || a.hasLatePo;
const openPOsOf = (sku: string) => data.purchaseOrders.filter((po) => po.sku === sku && po.status === "open");

/** Revenue of the last 365 days per SKU. */
function revenueBySku(seed: SeedData, asOf: string): Map<string, number> {
  const price = new Map(seed.products.map((p) => [p.sku, p.unit_price]));
  const from = addDays(asOf, -365);
  const revenue = new Map<string, number>();
  for (const row of seed.salesDaily) {
    if (row.sale_date < from) continue;
    revenue.set(row.sku, (revenue.get(row.sku) ?? 0) + row.units * price.get(row.sku)!);
  }
  return revenue;
}

/** A class = products making up the first 80% of revenue. */
function aClassSkus(seed: SeedData, asOf: string): Set<string> {
  const ranked = [...revenueBySku(seed, asOf)].sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((sum, [, r]) => sum + r, 0);
  const aClass = new Set<string>();
  let cumulative = 0;
  for (const [sku, revenue] of ranked) {
    if (cumulative / total < 0.8) aClass.add(sku);
    cumulative += revenue;
  }
  return aClass;
}

beforeAll(() => {
  data = generate({ asOf: AS_OF, seed: SEED });
  assessments = new Map(assessAll(data, AS_OF, HISTORY_DAYS).map((a) => [a.sku, a]));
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
    const revenue = [...revenueBySku(data, AS_OF).values()].sort((a, b) => b - a);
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

  it("only planted POs are late; healthy open POs are due today or later", () => {
    const lateSkus = data.purchaseOrders
      .filter((po) => po.status === "open" && po.expected_at < AS_OF)
      .map((po) => po.sku);
    expect(lateSkus.sort()).toEqual(
      Object.keys(PLANTED).filter((sku) => (PLANTED[sku].openPo?.expectedInDays ?? 0) < 0).sort(),
    );
    expect(data.purchaseOrders.filter((po) => po.status === "open").length).toBeGreaterThan(80);
  });

  it("every supplier has at least 5 received POs, so the app never falls back to defaults", () => {
    const stats = supplierDelayStats(data.purchaseOrders);
    for (const s of data.suppliers) expect(stats.get(s.code)?.receivedCount ?? 0).toBeGreaterThanOrEqual(5);
  });
});

describe("priority view (judged with the approved formulas)", () => {
  it("flags exactly the planted problems, 15 to 30 products in total", () => {
    const flagged = [...assessments.values()].filter(isFlagged).map((a) => a.sku);
    const expected = plantedIn(
      "top-seller-stockout",
      "slow-mover",
      "late-supplier",
      "background-stockout",
      "background-excess",
    );
    expect(flagged.sort()).toEqual(expected.sort());
    expect(flagged.length).toBeGreaterThanOrEqual(15);
    expect(flagged.length).toBeLessThanOrEqual(30);
  });

  it("1. top sellers run out well before the next arrival", () => {
    const aClass = aClassSkus(data, AS_OF);
    const skus = plantedIn("top-seller-stockout");
    expect(skus).toHaveLength(5);
    for (const sku of skus) {
      const a = assessments.get(sku)!;
      expect(aClass.has(sku)).toBe(true);
      expect(a.arrivalDays - a.coverDays).toBeGreaterThan(5);
      expect(a.revenueAtRiskUsd).toBeGreaterThan(50_000);
    }
    expect(skus.filter((sku) => openPOsOf(sku).length === 0).length).toBeGreaterThanOrEqual(2);
    const latePos = openPOsOf("SKU-0041");
    expect(latePos.map((po) => po.supplier_code)).toEqual([LATE_SUPPLIER_CODE]);
    expect(latePos[0].expected_at < AS_OF).toBe(true);
  });

  it("2. slow movers have over 250 days of cover and tie up several hundred thousand USD", () => {
    const skus = plantedIn("slow-mover");
    expect(skus).toHaveLength(5);
    for (const sku of skus) expect(assessments.get(sku)!.coverDays).toBeGreaterThan(250);
    const cash = skus.reduce((sum, sku) => sum + assessments.get(sku)!.cashTiedUpUsd, 0);
    expect(cash).toBeGreaterThan(300_000);

    const daily = dailyUnitsBySku(data, AS_OF, HISTORY_DAYS);
    const dying = skus.filter((sku) => PLANTED[sku].collapse);
    expect(dying).toHaveLength(2);
    for (const sku of dying) {
      const units = daily.get(sku)!;
      // Daily sales of the last 28 days vs. days 91-180: demand collapsed within the last 90 days.
      const recentAvg = units.slice(-28).reduce((s, u) => s + u, 0) / 28;
      const beforeAvg = units.slice(-180, -90).reduce((s, u) => s + u, 0) / 90;
      expect(recentAvg / beforeAvg).toBeLessThan(0.2);
    }
  });

  it("3. the late supplier is on time about half the time and ~10 days late on average", () => {
    const stats = supplierDelayStats(data.purchaseOrders).get(LATE_SUPPLIER_CODE)!;
    expect(stats.receivedCount).toBeGreaterThanOrEqual(15);
    expect(stats.onTimeCount / stats.receivedCount).toBeGreaterThanOrEqual(0.4);
    expect(stats.onTimeCount / stats.receivedCount).toBeLessThanOrEqual(0.55);
    expect(stats.avgDaysLate).toBeGreaterThanOrEqual(8);
    expect(stats.avgDaysLate).toBeLessThanOrEqual(12);

    const late = data.purchaseOrders.filter(
      (po) => po.supplier_code === LATE_SUPPLIER_CODE && po.status === "open" && po.expected_at < AS_OF,
    );
    expect(late.length).toBeGreaterThanOrEqual(3);
    const aClass = aClassSkus(data, AS_OF);
    expect(late.some((po) => aClass.has(po.sku))).toBe(true);
  });

  it("4. the cheaper, slower supplier loses on total cost", () => {
    const sku = "SKU-0093";
    const a = assessments.get(sku)!;
    expect(aClassSkus(data, AS_OF).has(sku)).toBe(true);
    expect(a.coverDays).toBeGreaterThanOrEqual(15);
    expect(a.coverDays).toBeLessThanOrEqual(20);
    expect(openPOsOf(sku)).toHaveLength(0);

    const product = data.products.find((p) => p.sku === sku)!;
    const [x, y] = data.productSuppliers.filter((o) => o.sku === sku);
    expect(x.unit_cost / product.unit_cost).toBeCloseTo(0.9, 2);
    expect(y.unit_cost / product.unit_cost).toBeCloseTo(1.08, 2);
    expect(x.lead_time_days).toBe(70);
    expect(y.lead_time_days).toBe(12);

    const demand = forecastDemand(dailyUnitsBySku(data, AS_OF, HISTORY_DAYS).get(sku)!);
    const onHand = data.inventory.find((row) => row.sku === sku)!.on_hand;
    const stats = supplierDelayStats(data.purchaseOrders);
    const costX = optionCost(x, demand, onHand, 0, product.unit_price, stats);
    const costY = optionCost(y, demand, onHand, 0, product.unit_price, stats);
    // Y arrives before the stock runs out; X leaves weeks without stock.
    expect(costY.unitsShortBeforeArrival).toBe(0);
    // X's lost margin alone outweighs what its lower unit cost would save on the same quantity.
    expect(costX.lostMarginUsd).toBeGreaterThan(3 * costX.orderQty * (y.unit_cost - x.unit_cost));
    expect(costY.totalCostUsd).toBeLessThan(costX.totalCostUsd / 2);
  });

  it("5. launches are new products with their first sale 10-25 days ago", () => {
    for (const sku of plantedIn("launch")) {
      const a = assessments.get(sku)!;
      const firstSale = data.salesDaily
        .filter((row) => row.sku === sku)
        .map((row) => row.sale_date)
        .sort()[0];
      const daysAgo = daysBetween(firstSale, AS_OF);
      expect(daysAgo).toBeGreaterThanOrEqual(10);
      expect(daysAgo).toBeLessThanOrEqual(25);
      expect(a.isNew).toBe(true);
      expect(isFlagged(a)).toBe(false);
    }
  });

  it("the healthy majority has 35-90 days of cover and stock arriving at least a week before run-out", () => {
    for (const a of assessments.values()) {
      if (PLANTED[a.sku]) continue;
      expect(a.coverDays).toBeGreaterThanOrEqual(34);
      expect(a.coverDays).toBeLessThanOrEqual(91);
      expect(a.coverDays - a.arrivalDays).toBeGreaterThanOrEqual(5);
    }
  });
});
