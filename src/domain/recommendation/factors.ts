import type { SupplierCostFactor } from "../contracts";

/**
 * What buying costs, priced on the same quantity for every supplier (comparisonQty)
 * so a bigger order from a slower supplier does not look dearer than it is.
 */
export const purchaseCostFactor: SupplierCostFactor = {
  key: "purchase-cost",
  label: "Purchase cost",
  explanation:
    "The supplier's quoted unit cost × the same quantity for every supplier (the largest order among them), " +
    "so suppliers are compared on price, not on how much each one needs you to order.",
  costUsd: (option) => option.comparisonQty * option.unitCost,
};

/**
 * What waiting for this supplier costs: units of demand not served before the order arrives
 * × gross margin per unit (price − standard cost, never negative).
 */
export const lostMarginFactor: SupplierCostFactor = {
  key: "lost-margin",
  label: "Expected lost margin",
  explanation:
    "Units of demand we cannot serve before this order arrives × gross margin per unit " +
    "(unit price − standard cost, never below 0). A slower supplier means more days without stock.",
  costUsd: (option, ctx) =>
    option.unitsShortBeforeArrival * Math.max(0, ctx.product.unitPrice - ctx.product.unitCost),
};

/** Every supplier-scoring factor, in dollars. Open/closed: a new factor is a new entry here. */
export const SUPPLIER_FACTORS: SupplierCostFactor[] = [purchaseCostFactor, lostMarginFactor];
