import type { TablesInsert } from "@/lib/database.types";
import {
  CATEGORIES,
  LEAD_DAYS,
  catalogSlot,
  pickSuppliers,
  round2,
  roundTo,
  supplierByCode,
} from "./catalog";
import { createRng, subSeed, type Rng } from "./rng";
import { PLANTED, type OptionSpec, type PlantedProduct } from "./scenarios";

export const PRODUCT_COUNT = 200;
/** Target revenue over the last 365 days. */
export const ANNUAL_REVENUE_USD = 80_000_000;

/** Everything the sales generator needs to draw a product's daily demand. */
export type DemandProfile = {
  /** Expected revenue over the last 365 days. */
  annualRevenue: number;
  peakDay: number;
  amplitude: number;
  /** 0.4 = +40% per year, -0.4 = -40% per year. */
  growthPerYear: number;
  /** Share of units sold on the website (the rest through retailers). */
  webShare: number;
  launchDaysAgo?: number;
  collapse?: { daysAgo: number; factor: number };
};

export type ProductPlan = {
  product: TablesInsert<"products">;
  /** First option is the usual supplier. */
  options: TablesInsert<"product_suppliers">[];
  demand: DemandProfile;
  planted: PlantedProduct | null;
};

/**
 * Pareto: revenue share by rank follows 1 / (rank + 8)^1.7, which puts ~78% of revenue
 * in the top 20% of products while keeping the best seller under 10% of the total.
 */
function revenueByRank(): number[] {
  const weights = Array.from({ length: PRODUCT_COUNT }, (_, i) => 1 / Math.pow(i + 1 + 8, 1.7));
  const total = weights.reduce((sum, w) => sum + w, 0);
  return weights.map((w) => (ANNUAL_REVENUE_USD * w) / total);
}

export function skuFor(index: number): string {
  return `SKU-${String(index + 1).padStart(4, "0")}`;
}

/** Fisher-Yates shuffle with the seeded generator. */
function shuffle<T>(items: T[], rng: Rng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function buildProductPlans(seed: number): ProductPlan[] {
  const revenue = revenueByRank();
  // Planted products take fixed ranks; everyone else gets a shuffled rank from what is left.
  const plantedRanks = new Set(Object.values(PLANTED).map((p) => p.revenueRank));
  const freeRanks = Array.from({ length: PRODUCT_COUNT }, (_, i) => i + 1).filter((r) => !plantedRanks.has(r));
  const shuffledRanks = shuffle(freeRanks, createRng(subSeed(seed, 1)));

  return Array.from({ length: PRODUCT_COUNT }, (_, index) => {
    const sku = skuFor(index);
    const planted = PLANTED[sku] ?? null;
    const rng = createRng(subSeed(seed, 2, index));
    return planted
      ? plantedPlan(sku, planted, revenue, rng)
      : generatedPlan(sku, index, revenue[shuffledRanks.pop()! - 1], rng);
  });
}

function generatedPlan(sku: string, index: number, annualRevenue: number, rng: Rng): ProductPlan {
  const slot = catalogSlot(index);
  const unitPrice = Math.min(120, Math.max(8, Math.round(slot.basePrice * rng.uniform(0.9, 1.1)))) - 0.01;
  const unitCost = round2(unitPrice * rng.uniform(0.35, 0.55));
  const annualUnits = annualRevenue / unitPrice;

  const options = pickSuppliers(slot.category, rng).map((supplier) => {
    const range = supplier.domestic ? LEAD_DAYS.domestic : LEAD_DAYS.overseas;
    const lead = supplier.baseLeadDays + rng.int(-3, 5);
    // Overseas is cheaper per unit but slower and sold in bigger minimum orders.
    const costFactor = supplier.domestic ? rng.uniform(1.02, 1.1) : rng.uniform(0.88, 0.97);
    const moqShare = supplier.domestic ? rng.uniform(0.04, 0.1) : rng.uniform(0.1, 0.2);
    return {
      sku,
      supplier_code: supplier.code,
      unit_cost: round2(unitCost * costFactor),
      moq: Math.min(2000, roundTo(annualUnits * moqShare, 50)),
      lead_time_days: Math.min(range.max, Math.max(range.min, lead)),
    };
  });

  const trendRoll = rng.next();
  const growthPerYear =
    trendRoll < 0.15 ? rng.uniform(0.3, 0.5) : trendRoll < 0.27 ? rng.uniform(-0.45, -0.3) : rng.uniform(-0.05, 0.1);
  const season = CATEGORIES[slot.category];

  return {
    product: { sku, name: slot.name, category: slot.category, unit_cost: unitCost, unit_price: unitPrice },
    options,
    demand: {
      annualRevenue,
      peakDay: season.peakDay,
      amplitude: season.amplitude * rng.uniform(0.7, 1.2),
      growthPerYear,
      webShare: rng.uniform(0.1, 0.5),
    },
    planted: null,
  };
}

function plantedPlan(sku: string, spec: PlantedProduct, revenue: number[], rng: Rng): ProductPlan {
  const unitCost = round2(spec.unitPrice * spec.costShare);
  const toOption = (option: OptionSpec): TablesInsert<"product_suppliers"> => {
    supplierByCode(option.supplierCode); // fails fast on a typo
    return {
      sku,
      supplier_code: option.supplierCode,
      unit_cost: round2(unitCost * option.costFactor),
      moq: option.moq,
      lead_time_days: option.leadTimeDays,
    };
  };
  const season = CATEGORIES[spec.category];

  return {
    product: { sku, name: spec.name, category: spec.category, unit_cost: unitCost, unit_price: spec.unitPrice },
    options: spec.options.map(toOption),
    demand: {
      annualRevenue: revenue[spec.revenueRank - 1],
      peakDay: season.peakDay,
      amplitude: season.amplitude,
      growthPerYear: spec.growthPerYear ?? 0,
      webShare: rng.uniform(0.15, 0.4),
      launchDaysAgo: spec.launchDaysAgo,
      collapse: spec.collapse,
    },
    planted: spec,
  };
}
