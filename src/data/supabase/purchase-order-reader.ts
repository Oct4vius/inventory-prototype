import type { SupabaseClient } from "@supabase/supabase-js";
import type { PurchaseOrderReader } from "@/data/ports";
import { type OpenPurchaseOrder, OpenPurchaseOrderSchema } from "@/domain/model";
import type { Database, Tables } from "@/lib/database.types";
import { mapRows } from "./map-result";

function toOpenPurchaseOrder(row: Tables<"purchase_orders">): OpenPurchaseOrder {
  return OpenPurchaseOrderSchema.parse({
    poNumber: row.po_number,
    sku: row.sku,
    supplierCode: row.supplier_code,
    qty: row.qty,
    unitCost: row.unit_cost,
    orderedAt: row.ordered_at,
    expectedAt: row.expected_at,
  });
}

export class SupabasePurchaseOrderReader implements PurchaseOrderReader {
  constructor(private readonly db: SupabaseClient<Database>) {}

  /**
   * Open POs, oldest expected date first (PO number breaks ties, so the order is stable).
   * Expected volume is a few hundred open POs, under the API's 1000-row cap.
   */
  async listOpen(filter?: { sku?: string; supplierCode?: string }): Promise<OpenPurchaseOrder[]> {
    let query = this.db.from("purchase_orders").select("*").eq("status", "open");
    if (filter?.sku !== undefined) query = query.eq("sku", filter.sku);
    if (filter?.supplierCode !== undefined) query = query.eq("supplier_code", filter.supplierCode);
    const result = await query.order("expected_at").order("po_number");
    return mapRows("open purchase orders", result, toOpenPurchaseOrder);
  }
}
