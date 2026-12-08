import type { BusinessRules } from "@/config/business-rules";
import type { ProductContext, SupplierReliability } from "./contracts";
import type { ProductSupplierOption, SupplierPoStats } from "./model";

/** Reliability assumed when a supplier's history is too thin: rules.supplierHistory defaults. */
function defaultReliability(
  supplierCode: string,
  basedOnPOs: number,
  rules: BusinessRules,
): SupplierReliability {
  return {
    supplierCode,
    onTimeRate: rules.supplierHistory.defaultOnTimeRate,
    avgDaysLate: 0,
    leadTimeSdDays: rules.supplierHistory.defaultDelaySdDays,
    basedOnPOs,
    isDefault: true,
  };
}

/**
 * How reliable a supplier is, from its received POs.
 * onTimeRate = onTimeCount / receivedCount; leadTimeSdDays = std dev of the delay.
 * Under rules.supplierHistory.minReceivedPOs received POs, the defaults are used instead.
 */
export function supplierReliability(stats: SupplierPoStats, rules: BusinessRules): SupplierReliability {
  if (stats.receivedCount < rules.supplierHistory.minReceivedPOs) {
    return defaultReliability(stats.code, stats.receivedCount, rules);
  }
  return {
    supplierCode: stats.code,
    onTimeRate: stats.onTimeCount / stats.receivedCount,
    avgDaysLate: stats.avgDaysLate,
    leadTimeSdDays: stats.delaySdDays,
    basedOnPOs: stats.receivedCount,
    isDefault: false,
  };
}

/** The supplier's reliability from the context, or the defaults when it has no entry. */
export function reliabilityFor(
  ctx: ProductContext,
  supplierCode: string,
  rules: BusinessRules,
): SupplierReliability {
  return ctx.reliability[supplierCode] ?? defaultReliability(supplierCode, 0, rules);
}

/** Supplier display name for sentences, falling back to its code. */
export function supplierName(ctx: ProductContext, supplierCode: string): string {
  return ctx.supplierNames[supplierCode] ?? supplierCode;
}

/** Lead time to plan with: quoted lead time + the supplier's average delay, in whole days. */
export function effectiveLeadTimeDays(
  option: ProductSupplierOption,
  reliability: SupplierReliability,
): number {
  return option.leadTimeDays + Math.round(reliability.avgDaysLate);
}
