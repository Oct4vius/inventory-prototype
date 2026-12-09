import { formatDate, formatDayCount, formatDaysOfCover } from "@/lib/format";
import type { PriorityRule, ProductContext } from "../contracts";
import { daysOfCover } from "../inventory";
import { projectStockout, type StockoutProjection } from "../stockout";
import { supplierName } from "../supplier";

/** "Runs out Dec 21 (13 days of cover)." or "Out of stock now." */
function runsOutSentence(ctx: ProductContext, stockoutDate: string): string {
  if (ctx.position.onHand === 0) return "Out of stock now.";
  const cover = daysOfCover(ctx.position.onHand, ctx.demand.dailyUnits);
  return `Runs out ${formatDate(stockoutDate)} (${formatDaysOfCover(cover)} of cover).`;
}

/** Where the next stock comes from and how many days the product is without stock. */
function nextDeliverySentence(ctx: ProductContext, p: StockoutProjection): string {
  const without = `${formatDayCount(p.gapDays)} without stock.`;
  const source = p.arrivalSource;
  if (source === null || p.nextArrivalDate === null) {
    return `No open PO and no supplier on file: assumes ${without}`;
  }
  const name = supplierName(ctx, source.supplierCode);
  const date = formatDate(p.nextArrivalDate);
  if (source.kind === "po") {
    return `Next delivery ${date} (${source.poNumber} from ${name}): ${without}`;
  }
  return `Next delivery if ordered today: ${date} (${name}): ${without}`;
}

/** Critical: the product runs out before new stock can arrive. Impact = revenue at risk. */
export const stockoutRule: PriorityRule = {
  id: "stockout-risk",
  label: "Stock-out risk",
  tone: "critical",
  explanation:
    "Stock runs out on as-of date + whole days of cover (on hand ÷ daily demand, rounded down). The next " +
    "delivery is the nearest open PO, pushed back by the supplier's average delay, or, with no open PO, an " +
    "order placed today with the fastest supplier. With no open PO and no supplier on file, one review " +
    "period without stock is assumed. " +
    "Revenue at risk = daily demand × days without stock × unit price.",
  evaluate(ctx, rules) {
    const p = projectStockout(ctx, rules);
    if (p.gapDays <= 0 || p.stockoutDate === null) return null;
    return {
      impactUsd: p.revenueAtRiskUsd,
      impactLabel: "Revenue at risk",
      summary: `${runsOutSentence(ctx, p.stockoutDate)} ${nextDeliverySentence(ctx, p)}`,
    };
  },
};
