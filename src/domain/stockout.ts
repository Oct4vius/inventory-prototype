import type { BusinessRules } from "@/config/business-rules";
import type { ProductContext } from "./contracts";
import { addDays, daysBetween, maxDate } from "./dates";
import type { IsoDate, OpenPurchaseOrder } from "./model";
import { effectiveLeadTimeDays, reliabilityFor } from "./supplier";

/** Where the next stock comes from: an open PO, or an order placed today with the fastest supplier. */
export type ArrivalSource =
  | { kind: "po"; poNumber: string; supplierCode: string }
  | { kind: "order_today"; supplierCode: string };

export type StockoutProjection = {
  /** Day the stock runs out; null when there is no demand. */
  stockoutDate: IsoDate | null;
  /** Estimated day new stock arrives; null with no demand, or no PO and no supplier on file. */
  nextArrivalDate: IsoDate | null;
  arrivalSource: ArrivalSource | null;
  /** Days without stock between the stock-out and the next arrival (0 if stock lasts). */
  gapDays: number;
  /** d × gapDays. */
  unitsShort: number;
  /** unitsShort × unit price. */
  revenueAtRiskUsd: number;
};

const NO_STOCKOUT: StockoutProjection = {
  stockoutDate: null,
  nextArrivalDate: null,
  arrivalSource: null,
  gapDays: 0,
  unitsShort: 0,
  revenueAtRiskUsd: 0,
};

/**
 * When an open PO will really arrive: expected date pushed by the supplier's average delay.
 * A PO already past its date can't arrive before today: max(expectedAt, as_of) + round(avgDaysLate).
 */
export function estimatedArrival(
  po: OpenPurchaseOrder,
  ctx: ProductContext,
  rules: BusinessRules,
): IsoDate {
  const delayDays = Math.round(reliabilityFor(ctx, po.supplierCode, rules).avgDaysLate);
  return addDays(maxDate(po.expectedAt, ctx.asOf), delayDays);
}

/**
 * The earliest estimated arrival among open POs; with no open PO, an order placed today
 * with the supplier option that has the shortest effective lead time. null with neither.
 */
function nextArrival(
  ctx: ProductContext,
  rules: BusinessRules,
): { date: IsoDate; source: ArrivalSource } | null {
  let best: { date: IsoDate; source: ArrivalSource } | null = null;

  for (const po of ctx.openPOs) {
    const date = estimatedArrival(po, ctx, rules);
    if (!best || date < best.date) {
      best = { date, source: { kind: "po", poNumber: po.poNumber, supplierCode: po.supplierCode } };
    }
  }
  if (best) return best;

  for (const option of ctx.options) {
    const leadTime = effectiveLeadTimeDays(option, reliabilityFor(ctx, option.supplierCode, rules));
    const date = addDays(ctx.asOf, leadTime);
    if (!best || date < best.date) {
      best = { date, source: { kind: "order_today", supplierCode: option.supplierCode } };
    }
  }
  return best;
}

/**
 * Will the product run out before new stock arrives, and what does it cost?
 * stockoutDate = as_of + floor(on hand / d).
 * gapDays = max(0, nextArrival − stockoutDate); with no PO and no supplier: one review period.
 * unitsShort = d × gapDays; revenueAtRisk = unitsShort × unit price. No demand: no stock-out.
 */
export function projectStockout(ctx: ProductContext, rules: BusinessRules): StockoutProjection {
  const d = ctx.demand.dailyUnits;
  if (d <= 0) return NO_STOCKOUT;

  const stockoutDate = addDays(ctx.asOf, Math.floor(ctx.position.onHand / d));
  const arrival = nextArrival(ctx, rules);
  // Assumption: with no PO and no supplier on file, count one review period without stock.
  const gapDays = arrival
    ? Math.max(0, daysBetween(stockoutDate, arrival.date))
    : rules.reviewPeriodDays;
  const unitsShort = d * gapDays;

  return {
    stockoutDate,
    nextArrivalDate: arrival?.date ?? null,
    arrivalSource: arrival?.source ?? null,
    gapDays,
    unitsShort,
    revenueAtRiskUsd: unitsShort * ctx.product.unitPrice,
  };
}
