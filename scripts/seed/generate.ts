import { BUSINESS_RULES } from "@/config/business-rules";
import type { TablesInsert } from "@/lib/database.types";
import { reliabilityByCode } from "@/domain/product-context";
import { aggregateDemand, aggregateSupplierStats } from "./aggregate";
import { SUPPLIERS } from "./catalog";
import { planInventory } from "./inventory";
import { buildProductPlans } from "./products";
import { generatePoHistory, numberPurchaseOrders } from "./purchase-orders";
import { generateSales } from "./sales";

/** Fixed random seed: the same seed and as_of always produce the same dataset. */
export const SEED = 67;

export type SeedData = {
  suppliers: TablesInsert<"suppliers">[];
  products: TablesInsert<"products">[];
  productSuppliers: TablesInsert<"product_suppliers">[];
  salesDaily: TablesInsert<"sales_daily">[];
  inventory: TablesInsert<"inventory">[];
  purchaseOrders: TablesInsert<"purchase_orders">[];
};

/** Pure: builds the whole dataset in memory, no I/O. Every date is relative to `asOf`. */
export function generate({ asOf, seed }: { asOf: string; seed: number }): SeedData {
  const suppliers = SUPPLIERS.map(({ code, name, country, payment_terms_days }) => ({
    code,
    name,
    country,
    payment_terms_days,
  }));
  const plans = buildProductPlans(seed);
  const sales = generateSales(plans, asOf, seed);
  const history = generatePoHistory(plans, sales.dailyUnits, asOf, seed);

  // Stock is sized against the demand and supplier delays the app will compute from these rows.
  const demand = aggregateDemand(plans.map((p) => p.product.sku), sales.rows, asOf);
  const reliability = reliabilityByCode(aggregateSupplierStats(suppliers, history, asOf), BUSINESS_RULES);
  const { inventory, openPOs } = planInventory(plans, demand, reliability, asOf, seed, BUSINESS_RULES);

  return {
    suppliers,
    products: plans.map((plan) => plan.product),
    productSuppliers: plans.flatMap((plan) => plan.options),
    salesDaily: sales.rows,
    inventory,
    purchaseOrders: numberPurchaseOrders([...history, ...openPOs]),
  };
}
