import type { TablesInsert } from "@/lib/database.types";
import { addDays } from "@/domain/dates";
import { dayOfYear } from "./dates";
import type { DemandProfile, ProductPlan } from "./products";
import { createRng, subSeed } from "./rng";

/** 18 months of daily sales, ending the day before as_of. */
export const HISTORY_DAYS = 548;

/**
 * Relative demand on a day (1 = average day): annual season x yearly trend x lifecycle.
 * `daysAgo` counts back from as_of (1 = yesterday).
 */
function demandShape(profile: DemandProfile, daysAgo: number, date: string): number {
  if (profile.launchDaysAgo !== undefined && daysAgo > profile.launchDaysAgo) return 0;
  const season = 1 + profile.amplitude * Math.cos((2 * Math.PI * (dayOfYear(date) - profile.peakDay)) / 365);
  const trend = Math.pow(1 + profile.growthPerYear, -daysAgo / 365);
  const collapsed = profile.collapse && daysAgo <= profile.collapse.daysAgo ? profile.collapse.factor : 1;
  return season * trend * collapsed;
}

export type SalesResult = {
  rows: TablesInsert<"sales_daily">[];
  /** Total units per product per day; index 0 = HISTORY_DAYS days ago, last = yesterday. */
  dailyUnits: Map<string, number[]>;
};

export function generateSales(plans: ProductPlan[], asOf: string, seed: number): SalesResult {
  const rows: TablesInsert<"sales_daily">[] = [];
  const dailyUnits = new Map<string, number[]>();

  plans.forEach((plan, index) => {
    const { sku, unit_price } = plan.product;
    const days = Array.from({ length: HISTORY_DAYS }, (_, i) => {
      const daysAgo = HISTORY_DAYS - i;
      const date = addDays(asOf, -daysAgo);
      return { daysAgo, date, shape: demandShape(plan.demand, daysAgo, date) };
    });

    // Scale the shape so the expected revenue of the last 365 days hits the product's target.
    const shapeLastYear = days.filter((d) => d.daysAgo <= 365).reduce((sum, d) => sum + d.shape, 0);
    const unitsPerShape = plan.demand.annualRevenue / (unit_price * shapeLastYear);

    const rng = createRng(subSeed(seed, 3, index));
    const units = days.map(({ date, shape }) => {
      const expected = shape * unitsPerShape;
      const web = rng.poisson(expected * plan.demand.webShare);
      const retail = rng.poisson(expected * (1 - plan.demand.webShare));
      if (retail > 0) rows.push({ sku, sale_date: date, channel: "retail", units: retail });
      if (web > 0) rows.push({ sku, sale_date: date, channel: "web", units: web });
      return retail + web;
    });
    dailyUnits.set(sku, units);
  });

  return { rows, dailyUnits };
}
