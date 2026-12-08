import type { PurchaseOrderReader } from "@/data/ports";
import type { OpenPurchaseOrder } from "@/domain/model";

/**
 * In-memory PurchaseOrderReader for tests. Same behaviour as SupabasePurchaseOrderReader.
 * Holds open POs only: the domain type has no status.
 */
export class FakePurchaseOrderReader implements PurchaseOrderReader {
  constructor(private readonly openOrders: OpenPurchaseOrder[]) {}

  async listOpen(filter?: { sku?: string; supplierCode?: string }): Promise<OpenPurchaseOrder[]> {
    return this.openOrders
      .filter((po) => filter?.sku === undefined || po.sku === filter.sku)
      .filter((po) => filter?.supplierCode === undefined || po.supplierCode === filter.supplierCode)
      .sort(
        (a, b) =>
          a.expectedAt.localeCompare(b.expectedAt) || a.poNumber.localeCompare(b.poNumber),
      );
  }
}
