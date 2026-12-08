import type { SupplierCostFactor } from "../contracts";

/** What the order itself costs: order quantity × the supplier's unit cost. */
export const purchaseCostFactor: SupplierCostFactor = {
  key: "purchase-cost",
  label: "Purchase cost",
  explanation: "Order quantity × the supplier's quoted unit cost.",
  costUsd: (option) => option.orderQty * option.unitCost,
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
    "(unit price − standard cost). A slower supplier means more days without stock.",
  costUsd: (option, ctx) =>
    option.unitsShortBeforeArrival * Math.max(0, ctx.product.unitPrice - ctx.product.unitCost),
};

/** Every supplier-scoring factor, in dollars. Open/closed: a new factor is a new entry here. */
export const SUPPLIER_FACTORS: SupplierCostFactor[] = [purchaseCostFactor, lostMarginFactor];
