import type { BusinessRules } from "@/config/business-rules";
import type { DemandStats, Product } from "./model";

export type AbcClass = "A" | "B" | "C";

/**
 * ABC classes by revenue (Pareto). Products sorted by revenue, highest first:
 * a product is A while the cumulative share of revenue BEFORE it is < aCumulativeShare (80%),
 * B while it is < bCumulativeShare (95%), otherwise C. With zero total revenue, all are C.
 */
export function abcClasses(
  revenueBySku: Record<string, number>,
  rules: BusinessRules,
): Record<string, AbcClass> {
  const entries = Object.entries(revenueBySku).sort(
    ([skuA, revenueA], [skuB, revenueB]) => revenueB - revenueA || skuA.localeCompare(skuB),
  );
  const total = entries.reduce((sum, [, revenue]) => sum + revenue, 0);

  const classes: Record<string, AbcClass> = {};
  let cumulative = 0;
  for (const [sku, revenue] of entries) {
    const shareBefore = total > 0 ? cumulative / total : 1;
    if (shareBefore < rules.abc.aCumulativeShare) classes[sku] = "A";
    else if (shareBefore < rules.abc.bCumulativeShare) classes[sku] = "B";
    else classes[sku] = "C";
    cumulative += revenue;
  }
  return classes;
}

/** Revenue of the last 365 days per sku: units sold × list price (0 without sales). The input of abcClasses. */
export function annualRevenueBySku(products: Product[], demandStats: DemandStats[]): Record<string, number> {
  const units = new Map(demandStats.map((s) => [s.sku, s.units365d]));
  return Object.fromEntries(products.map((p) => [p.sku, (units.get(p.sku) ?? 0) * p.unitPrice]));
}
