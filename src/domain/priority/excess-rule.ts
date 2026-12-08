import { formatDaysOfCover, formatUnits } from "@/lib/format";
import type { PriorityRule } from "../contracts";
import { excessStock } from "../excess";
import { unitsOnOrder } from "../inventory";

/** Warning: more stock than the cover limit needs. Impact = cash tied up at standard cost. */
export const excessRule: PriorityRule = {
  id: "excess-stock",
  label: "Excess stock",
  tone: "warning",
  explanation:
    "Stock covering more days than the configured excess limit. Excess units = on hand − daily demand × " +
    "the limit (all stock on hand when there are no recent sales). Cash tied up = excess units × " +
    "standard unit cost. New products are not flagged: launch stock is normal.",
  evaluate(ctx, rules) {
    const excess = excessStock(ctx, rules);
    if (excess === null) return null;

    const units = formatUnits(excess.excessUnits);
    let summary =
      excess.coverDays === null
        ? `No recent sales: all ${units} units are excess.`
        : `${formatDaysOfCover(excess.coverDays)} of cover vs a ` +
          `${rules.excess.coverDaysThreshold}-day limit: ${units} excess units.`;
    const onOrder = unitsOnOrder(ctx.openPOs);
    if (onOrder > 0) summary += ` ${formatUnits(onOrder)} more on order.`;

    return { impactUsd: excess.cashTiedUpUsd, impactLabel: "Cash tied up", summary };
  },
};
