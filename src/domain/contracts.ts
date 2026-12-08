import type { BusinessRules } from "@/config/business-rules";
import type {
  InventoryPosition,
  IsoDate,
  OpenPurchaseOrder,
  Product,
  ProductSupplierOption,
} from "./model";

/**
 * Domain output types and extension points (registries).
 * The domain functions that produce these live next to this file; services and UI
 * consume these types, so they are fixed here before anyone builds on them.
 */

// ---------- Demand and supplier reliability ----------

export type DemandEstimate = {
  /** Forecast units per day: blended 28/90-day average x trend factor. */
  dailyUnits: number;
  /** Std dev of daily units, for safety stock. */
  dailySd: number;
  /** 1 = flat, > 1 growing, < 1 declining (clamped by rules.demand.trendClamp). */
  trendFactor: number;
  /** Days of sales history before as_of (0 if never sold). */
  historyDays: number;
  /** History shorter than rules.newProduct.minHistoryDays: forecast is low-confidence. */
  isNewProduct: boolean;
};

export type SupplierReliability = {
  supplierCode: string;
  /** 0..1 */
  onTimeRate: number;
  avgDaysLate: number;
  /** Lead-time variability in days, for safety stock. */
  leadTimeSdDays: number;
  /** Received POs behind these figures. */
  basedOnPOs: number;
  /** True when history was too thin and rules.supplierHistory defaults were used. */
  isDefault: boolean;
};

/** Everything the domain needs to judge one product. Assembled by a service. */
export type ProductContext = {
  asOf: IsoDate;
  product: Product;
  demand: DemandEstimate;
  position: InventoryPosition;
  openPOs: OpenPurchaseOrder[];
  options: ProductSupplierOption[];
  /** Keyed by supplier code. */
  reliability: Record<string, SupplierReliability>;
  /** Supplier display names keyed by code, for plain-language sentences. */
  supplierNames: Record<string, string>;
};

// ---------- Priority view ----------

export type FindingTone = "critical" | "warning" | "info";

/** One reason a product needs action. Sentences are written by code, not the AI. */
export type PriorityFinding = {
  ruleId: string;
  label: string;
  tone: FindingTone;
  /** Money impact used for ranking. */
  impactUsd: number;
  /** What impactUsd measures, e.g. "Revenue at risk" or "Cash tied up". */
  impactLabel: string;
  /** Plain-language reason, e.g. "Runs out Dec 21; next PO arrives Jan 9 (19 days short)". */
  summary: string;
};

export type PriorityItem = {
  sku: string;
  name: string;
  category: string;
  onHand: number;
  daysOfCover: number | null;
  /** Highest impact first. */
  findings: PriorityFinding[];
  /** Max of the findings' impact (not the sum: the same money is not counted twice). */
  impactUsd: number;
};

/**
 * A priority reason (stock-out risk, excess stock, late supplier, ...).
 * Open/closed: a new reason is a new module added to the PRIORITY_RULES array.
 */
export interface PriorityRule {
  id: string;
  label: string;
  tone: FindingTone;
  /** Formula and assumptions in plain words, for the "How this is calculated" panel. */
  explanation: string;
  evaluate(
    ctx: ProductContext,
    rules: BusinessRules,
  ): Pick<PriorityFinding, "impactUsd" | "impactLabel" | "summary"> | null;
}

// ---------- Reorder recommendation ----------

/** A supplier option before cost factors are applied. */
export type SupplierOptionDraft = {
  supplierCode: string;
  unitCost: number;
  moq: number;
  /** Quoted lead time. The supplier's average delay is included in expectedArrival. */
  leadTimeDays: number;
  /** Order quantity for this supplier, rounded up to its MOQ. */
  orderQty: number;
  /** What this order costs: orderQty × unitCost. */
  orderCostUsd: number;
  /**
   * The same quantity for every option (the largest orderQty among them), so purchase costs
   * compare like for like: a slower supplier orders more units, which must not make it look dearer.
   */
  comparisonQty: number;
  /** as_of + lead time + the supplier's average delay. */
  expectedArrival: IsoDate;
  reliability: SupplierReliability;
  /** Units of demand not served before this order arrives. */
  unitsShortBeforeArrival: number;
  revenueAtRiskUsd: number;
};

export type SupplierCostLine = { factorKey: string; label: string; usd: number };

export type SupplierOptionEvaluation = SupplierOptionDraft & {
  costs: SupplierCostLine[];
  /** Sum of costs; the lowest wins. */
  totalCostUsd: number;
};

/**
 * A supplier-scoring factor expressed in dollars, so factors add up and compare.
 * Open/closed: a new factor is a new module added to the SUPPLIER_FACTORS array.
 */
export interface SupplierCostFactor {
  key: string;
  label: string;
  explanation: string;
  costUsd(option: SupplierOptionDraft, ctx: ProductContext, rules: BusinessRules): number;
}

export type ReorderRecommendation = {
  sku: string;
  /** Inventory position (on hand + on order) is at or below the reorder point. */
  needsReorder: boolean;
  safetyStock: number;
  reorderPoint: number;
  onOrder: number;
  /** Lowest total cost first. Empty when the product has no supplier options. */
  options: SupplierOptionEvaluation[];
  chosen: SupplierOptionEvaluation | null;
  /** Plain-language bullets explaining the choice and the trade-offs. */
  reasoning: string[];
};
