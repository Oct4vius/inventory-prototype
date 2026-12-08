import { daysBetween } from "./dates";
import type { IsoDate, OpenPurchaseOrder } from "./model";

export type LatePurchaseOrder = OpenPurchaseOrder & {
  /** Days between the expected date and as_of. */
  daysLate: number;
};

/**
 * Open POs past their expected date (expectedAt < as_of), with daysLate = as_of − expectedAt.
 * Most late first; ties by PO number so the order is stable.
 */
export function latePurchaseOrders(openPOs: OpenPurchaseOrder[], asOf: IsoDate): LatePurchaseOrder[] {
  return openPOs
    .filter((po) => po.expectedAt < asOf)
    .map((po) => ({ ...po, daysLate: daysBetween(po.expectedAt, asOf) }))
    .sort((a, b) => b.daysLate - a.daysLate || a.poNumber.localeCompare(b.poNumber));
}
