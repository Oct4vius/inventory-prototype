import { formatDate, formatPercent } from "@/lib/format";
import type { PriorityRule } from "../contracts";
import { formatDayCount } from "../dates";
import { latePurchaseOrders } from "../late-orders";
import { projectStockout } from "../stockout";
import { reliabilityFor, supplierName } from "../supplier";

/**
 * Warning: an open PO is past its expected date. Impact = the product's revenue at risk
 * (the same money as the stock-out finding, so the ranking uses the max, never the sum).
 */
export const lateSupplierRule: PriorityRule = {
  id: "late-supplier",
  label: "Late supplier",
  tone: "warning",
  explanation:
    "An open purchase order is past its expected date. Its impact is the product's revenue at risk " +
    "from the stock-out projection, which already pushes the PO back by the supplier's average delay, " +
    "so the same money is not counted twice.",
  evaluate(ctx, rules) {
    const late = latePurchaseOrders(ctx.openPOs, ctx.asOf);
    if (late.length === 0) return null;

    const po = late[0]; // the most late one
    const reliability = reliabilityFor(ctx, po.supplierCode, rules);
    const track = reliability.isDefault
      ? "not enough delivery history to rate it"
      : `on time ${formatPercent(reliability.onTimeRate)} of the time`;
    const impactUsd = projectStockout(ctx, rules).revenueAtRiskUsd;

    let summary =
      `${po.poNumber} from ${supplierName(ctx, po.supplierCode)} is ${formatDayCount(po.daysLate)} late ` +
      `(expected ${formatDate(po.expectedAt)}); ${track}.`;
    if (impactUsd === 0) summary += " Current stock covers the delay.";

    return { impactUsd, impactLabel: "Revenue at risk", summary };
  },
};
