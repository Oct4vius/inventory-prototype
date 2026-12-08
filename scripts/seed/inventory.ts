import type { TablesInsert } from "@/lib/database.types";
import { effectiveLeadDays, forecastDemand, type SupplierDelayStats } from "./app-formulas";
import { roundTo } from "./catalog";
import type { ProductPlan } from "./products";
import { ORDER_CYCLE_DAYS, draftPo, type PoDraft } from "./purchase-orders";
import { createRng, subSeed } from "./rng";

/** Healthy stock: 35-90 days of forecast demand, so neither stock-out nor excess fires. */
const HEALTHY_COVER_DAYS = { min: 35, max: 90 };
/** A healthy product's open PO arrives at least this many days before its stock runs out. */
const SAFETY_MARGIN_DAYS = 7;

/**
 * Today's stock and the open POs, sized from the forecast demand the app will compute
 * from the generated sales. Planted products follow their scenario; the rest are healthy.
 */
export function planInventory(
  plans: ProductPlan[],
  dailyUnits: Map<string, number[]>,
  stats: Map<string, SupplierDelayStats>,
  asOf: string,
  seed: number,
): { inventory: TablesInsert<"inventory">[]; openPOs: PoDraft[] } {
  const inventory: TablesInsert<"inventory">[] = [];
  const openPOs: PoDraft[] = [];

  plans.forEach((plan, index) => {
    const { sku } = plan.product;
    const { d } = forecastDemand(dailyUnits.get(sku)!);
    const openPo = (option: TablesInsert<"product_suppliers">, expectedInDays: number) =>
      openPOs.push(draftPo(option, asOf, expectedInDays, Math.max(option.moq, roundTo(d * ORDER_CYCLE_DAYS, 10))));

    if (plan.planted) {
      const { onHand, openPo: plannedPo } = plan.planted;
      const units = "units" in onHand ? onHand.units : Math.round(onHand.coverDays * d);
      inventory.push({ sku, on_hand: units, as_of: asOf });
      if (plannedPo) {
        openPo(plan.options.find((o) => o.supplier_code === plannedPo.supplierCode)!, plannedPo.expectedInDays);
      }
      return;
    }

    const rng = createRng(subSeed(seed, 5, index));
    const coverDays = rng.uniform(HEALTHY_COVER_DAYS.min, HEALTHY_COVER_DAYS.max);
    const wantsNoPo = rng.chance(0.3);
    const arrivalShare = rng.uniform(0.3, 1);
    inventory.push({ sku, on_hand: Math.round(coverDays * d), as_of: asOf });

    // Without an open PO, the app assumes we order today from the fastest supplier.
    const fastest = Math.min(...plan.options.map((o) => effectiveLeadDays(o, stats)));
    if (wantsNoPo && coverDays >= fastest + SAFETY_MARGIN_DAYS) return;

    // Otherwise an open PO from the usual supplier arrives (delay included) before the stock runs out.
    const usual = plan.options[0];
    const delay = stats.get(usual.supplier_code)?.avgDaysLate ?? 0;
    const latest = Math.min(usual.lead_time_days - 1, Math.floor(coverDays - delay - SAFETY_MARGIN_DAYS));
    openPo(usual, Math.max(1, Math.round(latest * arrivalShare)));
  });

  return { inventory, openPOs };
}
