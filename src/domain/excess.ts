import type { BusinessRules } from "@/config/business-rules";
import type { ProductContext } from "./contracts";
import { daysOfCover } from "./inventory";

export type ExcessStock = {
  /** Days of cover on hand; null when there is no demand. */
  coverDays: number | null;
  /** Units above what the cover limit needs. */
  excessUnits: number;
  /** excessUnits × standard unit cost. */
  cashTiedUpUsd: number;
};

/**
 * Stock beyond rules.excess.coverDaysThreshold days of demand, and the cash it ties up.
 * excessUnits = floor(on hand − d × threshold) when cover > threshold;
 * with no demand, all stock on hand is excess. cashTiedUp = excessUnits × unit cost.
 * null when not excess, and for new products (launch stock is normal).
 */
export function excessStock(ctx: ProductContext, rules: BusinessRules): ExcessStock | null {
  if (ctx.demand.isNewProduct) return null;

  const onHand = ctx.position.onHand;
  const d = ctx.demand.dailyUnits;
  const threshold = rules.excess.coverDaysThreshold;
  const coverDays = daysOfCover(onHand, d);

  let excessUnits: number;
  if (coverDays === null) {
    excessUnits = onHand; // no demand: every unit on hand is excess (0 if none)
  } else if (coverDays > threshold) {
    excessUnits = Math.floor(onHand - d * threshold);
  } else {
    excessUnits = 0;
  }
  if (excessUnits <= 0) return null;

  return { coverDays, excessUnits, cashTiedUpUsd: excessUnits * ctx.product.unitCost };
}
