import type { TablesInsert } from "@/lib/database.types";
import { roundTo, supplierByCode, type SupplierProfile } from "./catalog";
import { addDays } from "@/domain/dates";
import type { ProductPlan } from "./products";
import { createRng, subSeed, type Rng } from "./rng";
import { HISTORY_DAYS } from "./sales";

/** A purchase order before it gets its PO number. */
export type PoDraft = Omit<TablesInsert<"purchase_orders">, "po_number">;

/** Days of demand a PO is sized for. */
export const ORDER_CYCLE_DAYS = 45;

/** Days late (negative = early) for one delivery, following the supplier's reliability profile. */
function drawDelay(supplier: SupplierProfile, rng: Rng): number {
  // Always draw all three numbers so the random sequence stays aligned.
  const onTime = rng.chance(supplier.onTimeRate);
  const early = rng.int(0, 2);
  const late = 1 + rng.poisson(supplier.meanDaysLateWhenLate - 1);
  return onTime ? -early : late;
}

/** Units needed for one order cycle: average daily sales over `ORDER_CYCLE_DAYS` from `startDaysAgo`. */
function cycleQty(daily: number[], startDaysAgo: number, moq: number): number {
  const start = Math.max(0, daily.length - startDaysAgo);
  const window = daily.slice(start, start + ORDER_CYCLE_DAYS);
  const avg = window.length > 0 ? window.reduce((sum, u) => sum + u, 0) / window.length : 0;
  return Math.max(moq, roundTo(avg * ORDER_CYCLE_DAYS, 10));
}

export function draftPo(
  option: TablesInsert<"product_suppliers">,
  asOf: string,
  expectedInDays: number,
  qty: number,
): PoDraft {
  const expected = addDays(asOf, expectedInDays);
  return {
    sku: option.sku,
    supplier_code: option.supplier_code,
    qty,
    unit_cost: option.unit_cost,
    ordered_at: addDays(expected, -option.lead_time_days),
    expected_at: expected,
    received_at: null,
    status: "open",
  };
}

/**
 * Received (and a few cancelled) POs from the last 18 months: one every 30-60 days per product,
 * mostly from its usual supplier. A PO that would still be in transit today is not generated here:
 * open POs are planned together with the stock (see inventory.ts).
 */
export function generatePoHistory(
  plans: ProductPlan[],
  dailyUnits: Map<string, number[]>,
  asOf: string,
  seed: number,
): PoDraft[] {
  const orders: PoDraft[] = [];

  plans.forEach((plan, index) => {
    const rng = createRng(subSeed(seed, 4, index));
    const daily = dailyUnits.get(plan.product.sku)!;
    const [usual, ...others] = plan.options;
    const launchDaysAgo = plan.demand.launchDaysAgo;
    // A new product has one PO: its launch stock, arriving about a week before the first sale.
    let orderedDaysAgo =
      launchDaysAgo !== undefined
        ? launchDaysAgo + usual.lead_time_days + 7
        : HISTORY_DAYS + usual.lead_time_days - rng.int(0, 30);

    while (true) {
      const option = others.length === 0 || rng.chance(0.8) ? usual : rng.pick(others);
      const delay = drawDelay(supplierByCode(option.supplier_code), rng);
      const cancelled = rng.chance(0.02);
      const expectedDaysAgo = orderedDaysAgo - option.lead_time_days;
      // Stop at the first PO that would not have arrived by yesterday.
      if (expectedDaysAgo < 1 || expectedDaysAgo - delay < 1) break;

      const po = draftPo(option, asOf, -expectedDaysAgo, cycleQty(daily, expectedDaysAgo, option.moq));
      orders.push(
        cancelled
          ? { ...po, status: "cancelled" }
          : { ...po, status: "received", received_at: addDays(po.expected_at, delay) },
      );
      if (launchDaysAgo !== undefined) break;
      orderedDaysAgo -= rng.int(30, 60);
    }
  });

  return orders;
}

/** PO numbers in order date order: PO-00001, PO-00002, ... */
export function numberPurchaseOrders(drafts: PoDraft[]): TablesInsert<"purchase_orders">[] {
  const sorted = [...drafts].sort(
    (a, b) => a.ordered_at.localeCompare(b.ordered_at) || a.sku.localeCompare(b.sku),
  );
  return sorted.map((po, i) => ({ po_number: `PO-${String(i + 1).padStart(5, "0")}`, ...po }));
}
