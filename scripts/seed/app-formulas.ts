import { BUSINESS_RULES } from "@/config/business-rules";
import type { TablesInsert } from "@/lib/database.types";
import { addDays, daysBetween } from "./dates";
import type { SeedData } from "./generate";

/**
 * A small mirror of the approved formulas (docs/assumptions.md). The seed uses it to size
 * stock from the demand the app will see, and the tests use it to check that each planted
 * scenario fires and the healthy majority does not. The app's real implementation is in
 * src/domain; this copy exists because both were built in parallel.
 */

const rules = BUSINESS_RULES;

export type DemandForecast = {
  /** Forecast units per day. */
  d: number;
  /** Days since the first sale (0 if never sold). */
  historyDays: number;
  /** Std dev of daily units over the long window (or since the first sale). */
  dailySd: number;
};

/** `daily` = units per day, last element = the day before as_of. */
export function forecastDemand(daily: number[]): DemandForecast {
  const n = daily.length;
  const firstSale = daily.findIndex((units) => units > 0);
  if (firstSale < 0) return { d: 0, historyDays: 0, dailySd: 0 };
  const historyDays = n - firstSale;
  const sumDays = (fromDaysAgo: number, toDaysAgo: number) =>
    daily.slice(n - fromDaysAgo, n - toDaysAgo + 1).reduce((sum, u) => sum + u, 0);

  const { shortWindowDays, longWindowDays, shortWindowWeight, trendClamp } = rules.demand;
  const avgShort = sumDays(shortWindowDays, 1) / Math.min(shortWindowDays, historyDays);
  const lastLong = sumDays(longWindowDays, 1);
  const avgLong = lastLong / Math.min(longWindowDays, historyDays);
  // Trend: the long window vs. the one before it, so it needs two long windows of history.
  const prevLong = sumDays(2 * longWindowDays, longWindowDays + 1);
  const trend =
    historyDays < 2 * longWindowDays || prevLong === 0
      ? 1
      : Math.min(trendClamp.max, Math.max(trendClamp.min, lastLong / prevLong));

  const recent = daily.slice(n - Math.min(longWindowDays, historyDays));
  const mean = recent.reduce((sum, u) => sum + u, 0) / recent.length;
  const dailySd = Math.sqrt(recent.reduce((sum, u) => sum + (u - mean) ** 2, 0) / recent.length);

  return {
    d: (shortWindowWeight * avgShort + (1 - shortWindowWeight) * avgLong) * trend,
    historyDays,
    dailySd,
  };
}

export type SupplierDelayStats = {
  receivedCount: number;
  onTimeCount: number;
  /** Mean of max(received - expected, 0) over received POs, like v_supplier_po_stats. */
  avgDaysLate: number;
  /** Std dev of (received - expected) in days. */
  delaySdDays: number;
};

export function supplierDelayStats(
  purchaseOrders: Pick<TablesInsert<"purchase_orders">, "supplier_code" | "status" | "expected_at" | "received_at">[],
): Map<string, SupplierDelayStats> {
  const delays = new Map<string, number[]>();
  for (const po of purchaseOrders) {
    if (po.status !== "received" || !po.received_at) continue;
    const delay = Math.round((Date.parse(po.received_at) - Date.parse(po.expected_at)) / 86_400_000);
    delays.set(po.supplier_code, [...(delays.get(po.supplier_code) ?? []), delay]);
  }
  const stats = new Map<string, SupplierDelayStats>();
  for (const [code, list] of delays) {
    const mean = list.reduce((sum, d) => sum + d, 0) / list.length;
    stats.set(code, {
      receivedCount: list.length,
      onTimeCount: list.filter((d) => d <= 0).length,
      avgDaysLate: list.reduce((sum, d) => sum + Math.max(d, 0), 0) / list.length,
      delaySdDays: Math.sqrt(list.reduce((sum, d) => sum + (d - mean) ** 2, 0) / list.length),
    });
  }
  return stats;
}

/** Quoted lead time + the supplier's average days late. */
export function effectiveLeadDays(
  option: TablesInsert<"product_suppliers">,
  stats: Map<string, SupplierDelayStats>,
): number {
  return option.lead_time_days + (stats.get(option.supplier_code)?.avgDaysLate ?? 0);
}

/** z for the service level (95% -> 1.645), as in the approved safety-stock formula. */
const Z_BY_SERVICE_LEVEL: Record<number, number> = { 0.9: 1.282, 0.95: 1.645, 0.99: 2.326 };

/** SS = z * sqrt(LT * sd_d^2 + d^2 * sd_LT^2) */
export function safetyStock(demand: DemandForecast, leadDays: number, leadSdDays: number): number {
  const z = Z_BY_SERVICE_LEVEL[rules.serviceLevel];
  return z * Math.sqrt(leadDays * demand.dailySd ** 2 + demand.d ** 2 * leadSdDays ** 2);
}

export type OptionCost = {
  supplierCode: string;
  effectiveLeadDays: number;
  orderQty: number;
  purchaseCostUsd: number;
  unitsShortBeforeArrival: number;
  lostMarginUsd: number;
  totalCostUsd: number;
};

/** Supplier choice: purchase cost + gross margin lost on units short before the order arrives. */
export function optionCost(
  option: TablesInsert<"product_suppliers">,
  demand: DemandForecast,
  onHand: number,
  onOrder: number,
  unitPrice: number,
  stats: Map<string, SupplierDelayStats>,
): OptionCost {
  const lead = effectiveLeadDays(option, stats);
  const ss = safetyStock(demand, lead, stats.get(option.supplier_code)?.delaySdDays ?? 0);
  const needed = Math.ceil(demand.d * (lead + rules.reviewPeriodDays) + ss - onHand - onOrder);
  const orderQty = Math.max(option.moq, needed);
  const coverDays = onHand / demand.d;
  const unitsShort = demand.d * Math.max(0, lead - coverDays);
  const purchaseCostUsd = orderQty * option.unit_cost;
  const lostMarginUsd = unitsShort * (unitPrice - option.unit_cost);
  return {
    supplierCode: option.supplier_code,
    effectiveLeadDays: lead,
    orderQty,
    purchaseCostUsd,
    unitsShortBeforeArrival: unitsShort,
    lostMarginUsd,
    totalCostUsd: purchaseCostUsd + lostMarginUsd,
  };
}

export type ProductAssessment = {
  sku: string;
  d: number;
  /** Infinity when there is no demand. */
  coverDays: number;
  isNew: boolean;
  /** Days from as_of until the next stock arrives (nearest open PO, or ordering today). */
  arrivalDays: number;
  /** Days without stock before that arrival (0 = no stock-out risk). */
  gapDays: number;
  revenueAtRiskUsd: number;
  cashTiedUpUsd: number;
  hasLatePo: boolean;
};

/** Applies the priority rules (stock-out risk, excess, late supplier) to one product. */
export function assessProduct(input: {
  asOf: string;
  product: TablesInsert<"products">;
  onHand: number;
  daily: number[];
  options: TablesInsert<"product_suppliers">[];
  openPOs: TablesInsert<"purchase_orders">[];
  stats: Map<string, SupplierDelayStats>;
}): ProductAssessment {
  const { asOf, product, onHand, options, openPOs, stats } = input;
  const demand = forecastDemand(input.daily);
  const coverDays = demand.d > 0 ? onHand / demand.d : Infinity;
  const isNew = demand.historyDays < rules.newProduct.minHistoryDays;

  const avgLate = (code: string) => stats.get(code)?.avgDaysLate ?? 0;
  const arrivalDays =
    openPOs.length > 0
      ? Math.min(...openPOs.map((po) => Math.max(daysBetween(asOf, po.expected_at), 0) + avgLate(po.supplier_code)))
      : options.length > 0
        ? Math.min(...options.map((option) => effectiveLeadDays(option, stats)))
        : rules.reviewPeriodDays;
  const gapDays = Math.max(0, arrivalDays - coverDays);

  const excessUnits = demand.d > 0 ? onHand - demand.d * rules.excess.coverDaysThreshold : onHand;
  const isExcess = !isNew && coverDays > rules.excess.coverDaysThreshold;

  return {
    sku: product.sku,
    d: demand.d,
    coverDays,
    isNew,
    arrivalDays,
    gapDays,
    revenueAtRiskUsd: demand.d * gapDays * product.unit_price,
    cashTiedUpUsd: isExcess ? excessUnits * product.unit_cost : 0,
    hasLatePo: openPOs.some((po) => po.expected_at < asOf),
  };
}

/** Rebuilds units per product per day from sales rows; last element = the day before as_of. */
export function dailyUnitsBySku(data: SeedData, asOf: string, days: number): Map<string, number[]> {
  const daily = new Map(data.products.map((p) => [p.sku, new Array<number>(days).fill(0)]));
  for (const row of data.salesDaily) {
    const index = days - daysBetween(row.sale_date, asOf);
    if (index >= 0 && index < days) daily.get(row.sku)![index] += row.units;
  }
  return daily;
}

/** Revenue of the last 365 days per SKU (units x list price), the basis of ABC classes. */
export function revenueBySku(data: SeedData, asOf: string): Map<string, number> {
  const price = new Map(data.products.map((p) => [p.sku, p.unit_price]));
  const from = addDays(asOf, -365);
  const revenue = new Map<string, number>();
  for (const row of data.salesDaily) {
    if (row.sale_date < from || row.sale_date >= asOf) continue;
    revenue.set(row.sku, (revenue.get(row.sku) ?? 0) + row.units * price.get(row.sku)!);
  }
  return revenue;
}

/** Judges every product from the generated rows only, the way the app will. */
export function assessAll(data: SeedData, asOf: string, days: number): ProductAssessment[] {
  const stats = supplierDelayStats(data.purchaseOrders);
  const daily = dailyUnitsBySku(data, asOf, days);
  const onHand = new Map(data.inventory.map((row) => [row.sku, row.on_hand]));
  return data.products.map((product) =>
    assessProduct({
      asOf,
      product,
      onHand: onHand.get(product.sku) ?? 0,
      daily: daily.get(product.sku)!,
      options: data.productSuppliers.filter((o) => o.sku === product.sku),
      openPOs: data.purchaseOrders.filter((po) => po.sku === product.sku && po.status === "open"),
      stats,
    }),
  );
}
