import { LATE_SUPPLIER_CODE, type Category } from "./catalog";

/**
 * Planted demo scenarios: fixed SKUs with hand-picked names, suppliers and stock levels,
 * so the priority view always has the same stories to tell. See SCENARIOS.md.
 * Stock is set in days of cover of the forecast demand computed from the generated sales,
 * so each scenario keeps its margin whatever the as_of date.
 */

export type ScenarioId =
  | "top-seller-stockout"
  | "slow-mover"
  | "late-supplier"
  | "cheapest-is-wrong"
  | "launch"
  | "background-stockout"
  | "background-excess";

export type OptionSpec = {
  supplierCode: string;
  /** Supplier quote as a multiple of the product's standard cost. */
  costFactor: number;
  leadTimeDays: number;
  moq: number;
};

export type PlantedProduct = {
  scenario: ScenarioId;
  name: string;
  category: Category;
  unitPrice: number;
  /** Standard cost as a share of the price. */
  costShare: number;
  /** 1 = best seller. Sets the product's share of revenue over the last 365 days. */
  revenueRank: number;
  growthPerYear?: number;
  /** New product: no sales before this many days ago. */
  launchDaysAgo?: number;
  /** Dying product: demand drops to `factor` of normal for the last `daysAgo` days. */
  collapse?: { daysAgo: number; factor: number };
  /** First option is the usual supplier. */
  options: OptionSpec[];
  onHand: { coverDays: number } | { units: number };
  /** Negative expectedInDays = already past its expected date (late). */
  openPo: { supplierCode: string; expectedInDays: number } | null;
};

const LATE = LATE_SUPPLIER_CODE;

export const PLANTED: Record<string, PlantedProduct> = {
  // 1. Top sellers about to stock out.
  "SKU-0012": {
    scenario: "top-seller-stockout", name: "Insulated Steel Tumbler 20oz", category: "Kitchen",
    unitPrice: 28, costShare: 0.4, revenueRank: 1,
    options: [
      { supplierCode: "SUP-07", costFactor: 0.95, leadTimeDays: 46, moq: 2000 },
      { supplierCode: "SUP-09", costFactor: 0.92, leadTimeDays: 52, moq: 2000 },
    ],
    onHand: { coverDays: 8 }, openPo: null,
  },
  "SKU-0027": {
    scenario: "top-seller-stockout", name: "Weighted Throw Blanket 15lb", category: "Home",
    unitPrice: 79, costShare: 0.42, revenueRank: 3,
    options: [
      { supplierCode: "SUP-03", costFactor: 1.06, leadTimeDays: 14, moq: 300 },
      { supplierCode: "SUP-12", costFactor: 0.9, leadTimeDays: 62, moq: 1000 },
    ],
    onHand: { coverDays: 4 }, openPo: null,
  },
  "SKU-0041": {
    scenario: "top-seller-stockout", name: "Ceramic Nonstick Cookware Set 10pc", category: "Kitchen",
    unitPrice: 119, costShare: 0.45, revenueRank: 5,
    options: [
      { supplierCode: LATE, costFactor: 0.94, leadTimeDays: 50, moq: 500 },
      { supplierCode: "SUP-09", costFactor: 0.97, leadTimeDays: 48, moq: 500 },
    ],
    // Its only open PO is from the late supplier and is already 9 days overdue.
    onHand: { coverDays: 2 }, openPo: { supplierCode: LATE, expectedInDays: -9 },
  },
  "SKU-0058": {
    scenario: "top-seller-stockout", name: "Sonic Electric Toothbrush", category: "Personal Care",
    unitPrice: 59, costShare: 0.38, revenueRank: 8,
    options: [
      { supplierCode: "SUP-07", costFactor: 0.94, leadTimeDays: 44, moq: 1000 },
      { supplierCode: "SUP-14", costFactor: 1.05, leadTimeDays: 35, moq: 300 },
    ],
    onHand: { coverDays: 11 }, openPo: { supplierCode: "SUP-07", expectedInDays: 30 },
  },
  "SKU-0076": {
    scenario: "top-seller-stockout", name: "Non-Slip Yoga Mat 6mm", category: "Fitness",
    unitPrice: 36, costShare: 0.4, revenueRank: 12,
    options: [
      { supplierCode: "SUP-15", costFactor: 0.95, leadTimeDays: 40, moq: 1000 },
      { supplierCode: "SUP-04", costFactor: 1.08, leadTimeDays: 12, moq: 200 },
    ],
    onHand: { coverDays: 6 }, openPo: { supplierCode: "SUP-15", expectedInDays: 25 },
  },

  // 2. Slow movers with cash tied up (3 overstocked, 2 dying).
  "SKU-0104": {
    scenario: "slow-mover", name: "Espresso Machine Deluxe", category: "Kitchen",
    unitPrice: 119, costShare: 0.55, revenueRank: 60,
    options: [{ supplierCode: "SUP-14", costFactor: 1, leadTimeDays: 35, moq: 200 }],
    onHand: { coverDays: 340 }, openPo: null,
  },
  "SKU-0119": {
    scenario: "slow-mover", name: "Adjustable Dumbbell Set 50lb", category: "Fitness",
    unitPrice: 115, costShare: 0.5, revenueRank: 55,
    options: [{ supplierCode: "SUP-15", costFactor: 0.97, leadTimeDays: 42, moq: 300 }],
    onHand: { coverDays: 380 }, openPo: null,
  },
  "SKU-0135": {
    scenario: "slow-mover", name: "Carry-On Spinner Suitcase", category: "Travel",
    unitPrice: 109, costShare: 0.5, revenueRank: 65,
    options: [{ supplierCode: "SUP-07", costFactor: 0.96, leadTimeDays: 47, moq: 300 }],
    onHand: { coverDays: 450 }, openPo: null,
  },
  "SKU-0150": {
    scenario: "slow-mover", name: "Smart Baby Monitor HD", category: "Baby",
    unitPrice: 99, costShare: 0.52, revenueRank: 35, collapse: { daysAgo: 80, factor: 0.06 },
    options: [{ supplierCode: "SUP-07", costFactor: 0.95, leadTimeDays: 45, moq: 500 }],
    onHand: { units: 2600 }, openPo: null,
  },
  "SKU-0166": {
    scenario: "slow-mover", name: "LED Galaxy Projector Lamp", category: "Home",
    unitPrice: 49, costShare: 0.5, revenueRank: 30, collapse: { daysAgo: 75, factor: 0.08 },
    options: [{ supplierCode: "SUP-07", costFactor: 0.93, leadTimeDays: 44, moq: 1000 }],
    onHand: { units: 5200 }, openPo: null,
  },

  // 3. The consistently late supplier: open POs past their expected date (plus SKU-0041 above).
  "SKU-0033": {
    scenario: "late-supplier", name: "Bamboo Bath Mat", category: "Home",
    unitPrice: 34, costShare: 0.42, revenueRank: 45,
    options: [
      { supplierCode: LATE, costFactor: 0.95, leadTimeDays: 52, moq: 500 },
      { supplierCode: "SUP-03", costFactor: 1.07, leadTimeDays: 15, moq: 200 },
    ],
    onHand: { coverDays: 60 }, openPo: { supplierCode: LATE, expectedInDays: -14 },
  },
  "SKU-0088": {
    scenario: "late-supplier", name: "Stoneware Pet Bowl Set", category: "Pet",
    unitPrice: 24, costShare: 0.4, revenueRank: 70,
    options: [
      { supplierCode: LATE, costFactor: 0.94, leadTimeDays: 50, moq: 500 },
      { supplierCode: "SUP-02", costFactor: 1.06, leadTimeDays: 9, moq: 150 },
    ],
    onHand: { coverDays: 55 }, openPo: { supplierCode: LATE, expectedInDays: -5 },
  },
  "SKU-0142": {
    scenario: "late-supplier", name: "Patio String Lights 48ft", category: "Outdoor",
    unitPrice: 39, costShare: 0.45, revenueRank: 95,
    options: [{ supplierCode: LATE, costFactor: 0.96, leadTimeDays: 55, moq: 500 }],
    onHand: { coverDays: 70 }, openPo: { supplierCode: LATE, expectedInDays: -21 },
  },

  // 4. The cheapest supplier is the wrong choice: X (SUP-10) is 10% cheaper but takes 70 days.
  "SKU-0093": {
    scenario: "cheapest-is-wrong", name: "Cast Iron Dutch Oven 6qt", category: "Kitchen",
    unitPrice: 64, costShare: 0.45, revenueRank: 6,
    options: [
      { supplierCode: "SUP-10", costFactor: 0.9, leadTimeDays: 70, moq: 1000 },
      { supplierCode: "SUP-01", costFactor: 1.08, leadTimeDays: 12, moq: 200 },
    ],
    // 13 days: below the reorder point (~14 days with Y), so the page says "Reorder now",
    // yet Y's 12-day delivery still lands before the stock runs out (no stock-out flag).
    onHand: { coverDays: 13 }, openPo: null,
  },

  // 5. Launches: first sale 12 to 23 days ago. Launch stock is high on purpose (not excess).
  "SKU-0198": {
    scenario: "launch", name: "Smart Mug Warmer", category: "Kitchen",
    unitPrice: 42, costShare: 0.45, revenueRank: 150, launchDaysAgo: 12,
    options: [{ supplierCode: "SUP-01", costFactor: 1.04, leadTimeDays: 11, moq: 200 }],
    onHand: { coverDays: 150 }, openPo: null,
  },
  "SKU-0199": {
    scenario: "launch", name: "Cordless Pet Hair Vacuum", category: "Pet",
    unitPrice: 69, costShare: 0.48, revenueRank: 120, launchDaysAgo: 18,
    options: [
      { supplierCode: "SUP-06", costFactor: 1.05, leadTimeDays: 20, moq: 150 },
      { supplierCode: "SUP-11", costFactor: 0.92, leadTimeDays: 58, moq: 600 },
    ],
    onHand: { coverDays: 100 }, openPo: null,
  },
  "SKU-0200": {
    scenario: "launch", name: "Silicone Travel Bottle Set", category: "Travel",
    unitPrice: 22, costShare: 0.38, revenueRank: 170, launchDaysAgo: 23,
    options: [{ supplierCode: "SUP-03", costFactor: 1.05, leadTimeDays: 15, moq: 300 }],
    onHand: { coverDays: 80 }, openPo: null,
  },

  // Background: a few ordinary B/C-class problems so the list is not only the planted stories.
  "SKU-0019": {
    scenario: "background-stockout", name: "Retractable Dog Leash 16ft", category: "Pet",
    unitPrice: 26, costShare: 0.42, revenueRank: 80,
    options: [{ supplierCode: "SUP-06", costFactor: 1, leadTimeDays: 21, moq: 200 }],
    onHand: { coverDays: 7 }, openPo: { supplierCode: "SUP-06", expectedInDays: 16 },
  },
  "SKU-0070": {
    scenario: "background-stockout", name: "Packing Cubes Set of 6", category: "Travel",
    unitPrice: 29, costShare: 0.4, revenueRank: 50,
    options: [{ supplierCode: "SUP-12", costFactor: 0.97, leadTimeDays: 60, moq: 800 }],
    onHand: { coverDays: 30 }, openPo: null,
  },
  "SKU-0157": {
    scenario: "background-stockout", name: "Silicone Bib Set 3pc", category: "Baby",
    unitPrice: 16, costShare: 0.36, revenueRank: 110,
    options: [{ supplierCode: "SUP-02", costFactor: 1, leadTimeDays: 8, moq: 150 }],
    onHand: { coverDays: 2 }, openPo: { supplierCode: "SUP-02", expectedInDays: 7 },
  },
  "SKU-0061": {
    scenario: "background-excess", name: "Ceramic Table Lamp", category: "Home",
    unitPrice: 68, costShare: 0.48, revenueRank: 90,
    options: [{ supplierCode: "SUP-09", costFactor: 0.95, leadTimeDays: 48, moq: 300 }],
    onHand: { coverDays: 165 }, openPo: null,
  },
  "SKU-0110": {
    scenario: "background-excess", name: "High-Density Foam Roller 18in", category: "Fitness",
    unitPrice: 25, costShare: 0.4, revenueRank: 100,
    options: [{ supplierCode: "SUP-05", costFactor: 1.02, leadTimeDays: 18, moq: 200 }],
    onHand: { coverDays: 145 }, openPo: null,
  },
  "SKU-0127": {
    scenario: "background-excess", name: "Boar Bristle Hairbrush", category: "Personal Care",
    unitPrice: 14, costShare: 0.36, revenueRank: 130,
    options: [{ supplierCode: "SUP-06", costFactor: 1, leadTimeDays: 20, moq: 300 }],
    onHand: { coverDays: 185 }, openPo: null,
  },
  "SKU-0183": {
    scenario: "background-excess", name: "Digital Luggage Scale", category: "Travel",
    unitPrice: 18, costShare: 0.4, revenueRank: 160,
    options: [{ supplierCode: "SUP-15", costFactor: 0.96, leadTimeDays: 40, moq: 500 }],
    onHand: { coverDays: 210 }, openPo: null,
  },
};
