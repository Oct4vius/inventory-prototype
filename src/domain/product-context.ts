import type { BusinessRules } from "@/config/business-rules";
import type { ProductContext, SupplierReliability } from "./contracts";
import { estimateDemand } from "./demand";
import type {
  DemandStats,
  InventoryPosition,
  IsoDate,
  OpenPurchaseOrder,
  Product,
  ProductSupplierOption,
  SupplierPoStats,
} from "./model";
import { supplierReliability } from "./supplier";

/** Everything the readers return, before it is grouped per product. */
export type ProductContextInputs = {
  asOf: IsoDate;
  products: Product[];
  demandStats: DemandStats[];
  positions: InventoryPosition[];
  options: ProductSupplierOption[];
  openPOs: OpenPurchaseOrder[];
  supplierStats: SupplierPoStats[];
};

/** Reliability per supplier code, from each supplier's PO history. */
export function reliabilityByCode(
  stats: SupplierPoStats[],
  rules: BusinessRules,
): Record<string, SupplierReliability> {
  return Object.fromEntries(stats.map((s) => [s.code, supplierReliability(s, rules)]));
}

/** Demand stats for a product with no sales row: it has never sold. */
function noSales(sku: string): DemandStats {
  return {
    sku,
    units28d: 0,
    units90d: 0,
    units90dYearAgo: 0,
    units365d: 0,
    webUnits365d: 0,
    dailySd90d: 0,
    firstSaleDate: null,
  };
}

function groupBySku<T extends { sku: string }>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.sku, [...(groups.get(row.sku) ?? []), row]);
  return groups;
}

/**
 * One ProductContext per product, in the products' order: the input of every priority rule
 * and of the reorder recommendation. Used by the app's services and by the seed, so both
 * judge the data the same way. A product with no inventory row has 0 on hand.
 */
export function assembleProductContexts(
  inputs: ProductContextInputs,
  rules: BusinessRules,
): ProductContext[] {
  const { asOf } = inputs;
  const demandBySku = new Map(inputs.demandStats.map((s) => [s.sku, s]));
  const positionBySku = new Map(inputs.positions.map((p) => [p.sku, p]));
  const optionsBySku = groupBySku(inputs.options);
  const posBySku = groupBySku(inputs.openPOs);
  const reliability = reliabilityByCode(inputs.supplierStats, rules);
  const supplierNames = Object.fromEntries(inputs.supplierStats.map((s) => [s.code, s.name]));

  return inputs.products.map((product) => ({
    asOf,
    product,
    demand: estimateDemand(demandBySku.get(product.sku) ?? noSales(product.sku), asOf, rules),
    position: positionBySku.get(product.sku) ?? { sku: product.sku, onHand: 0, asOf },
    openPOs: posBySku.get(product.sku) ?? [],
    options: optionsBySku.get(product.sku) ?? [],
    reliability,
    supplierNames,
  }));
}
