import type { SupabaseClient } from "@supabase/supabase-js";
import type { DemandReader } from "@/data/ports";
import {
  type DemandStats,
  DemandStatsSchema,
  type WeeklySales,
  WeeklySalesSchema,
} from "@/domain/model";
import type { Database, Tables } from "@/lib/database.types";
import { mapRow, mapRows } from "./map-result";

// The generated view types mark every column nullable; the views coalesce them,
// and zod rejects a null that slips through.
function toDemandStats(row: Tables<"v_product_demand">): DemandStats {
  return DemandStatsSchema.parse({
    sku: row.sku,
    units28d: row.units_28d,
    units90d: row.units_90d,
    units90dYearAgo: row.units_90d_year_ago,
    units365d: row.units_365d,
    webUnits365d: row.web_units_365d,
    dailySd90d: row.daily_sd_90d,
    firstSaleDate: row.first_sale_date,
  });
}

function toWeeklySales(row: Tables<"v_sales_weekly">): WeeklySales {
  return WeeklySalesSchema.parse({
    sku: row.sku,
    weekStart: row.week_start,
    retailUnits: row.retail_units,
    webUnits: row.web_units,
  });
}

/** Reads the aggregation views: raw sales rows never leave the database. */
export class SupabaseDemandReader implements DemandReader {
  constructor(private readonly db: SupabaseClient<Database>) {}

  /** One row per product (~200), well under the API's 1000-row cap. Ordered by sku. */
  async listStats(): Promise<DemandStats[]> {
    const result = await this.db.from("v_product_demand").select("*").order("sku");
    return mapRows("demand stats", result, toDemandStats);
  }

  async getStats(sku: string): Promise<DemandStats | null> {
    const result = await this.db
      .from("v_product_demand")
      .select("*")
      .eq("sku", sku)
      .maybeSingle();
    return mapRow("demand stats", result, toDemandStats);
  }

  /** ~80 weeks of history per product, well under the API's 1000-row cap. */
  async weeklySales(sku: string): Promise<WeeklySales[]> {
    const result = await this.db
      .from("v_sales_weekly")
      .select("*")
      .eq("sku", sku)
      .order("week_start");
    return mapRows("weekly sales", result, toWeeklySales);
  }
}
