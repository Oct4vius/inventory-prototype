import type { SupabaseClient } from "@supabase/supabase-js";
import type { SupplierReader } from "@/data/ports";
import {
  type ProductSupplierOption,
  ProductSupplierOptionSchema,
  type SupplierPoStats,
  SupplierPoStatsSchema,
} from "@/domain/model";
import type { Database, Tables } from "@/lib/database.types";
import { mapRows } from "./map-result";

function toOption(row: Tables<"product_suppliers">): ProductSupplierOption {
  return ProductSupplierOptionSchema.parse({
    sku: row.sku,
    supplierCode: row.supplier_code,
    unitCost: row.unit_cost,
    moq: row.moq,
    leadTimeDays: row.lead_time_days,
  });
}

// The generated view types mark the counts nullable; the view coalesces them,
// and zod rejects a null that slips through.
function toPoStats(row: Tables<"v_supplier_po_stats">): SupplierPoStats {
  return SupplierPoStatsSchema.parse({
    code: row.supplier_code,
    name: row.name,
    country: row.country,
    paymentTermsDays: row.payment_terms_days,
    receivedCount: row.received_count,
    onTimeCount: row.on_time_count,
    avgDaysLate: row.avg_days_late,
    delaySdDays: row.delay_sd_days,
    openCount: row.open_count,
    openLateCount: row.open_late_count,
  });
}

export class SupabaseSupplierReader implements SupplierReader {
  constructor(private readonly db: SupabaseClient<Database>) {}

  /**
   * Ordered by sku, then supplier. 1 to 3 options per product means at most ~600 rows,
   * under the API's 1000-row cap.
   */
  async listOptions(sku?: string): Promise<ProductSupplierOption[]> {
    let query = this.db.from("product_suppliers").select("*");
    if (sku !== undefined) query = query.eq("sku", sku);
    const result = await query.order("sku").order("supplier_code");
    return mapRows("supplier options", result, toOption);
  }

  /** One row per supplier (15), ordered by supplier code. */
  async listPoStats(): Promise<SupplierPoStats[]> {
    const result = await this.db.from("v_supplier_po_stats").select("*").order("supplier_code");
    return mapRows("supplier stats", result, toPoStats);
  }
}
