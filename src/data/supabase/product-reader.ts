import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductReader } from "@/data/ports";
import { type Product, ProductSchema } from "@/domain/model";
import type { Database, Tables } from "@/lib/database.types";
import { mapRow, mapRows } from "./map-result";

function toProduct(row: Tables<"products">): Product {
  return ProductSchema.parse({
    sku: row.sku,
    name: row.name,
    category: row.category,
    unitCost: row.unit_cost,
    unitPrice: row.unit_price,
  });
}

export class SupabaseProductReader implements ProductReader {
  constructor(private readonly db: SupabaseClient<Database>) {}

  /** Ordered by sku. ~200 products, well under the API's 1000-row cap. */
  async list(): Promise<Product[]> {
    const result = await this.db.from("products").select("*").order("sku");
    return mapRows("products", result, toProduct);
  }

  async getBySku(sku: string): Promise<Product | null> {
    const result = await this.db.from("products").select("*").eq("sku", sku).maybeSingle();
    return mapRow("product", result, toProduct);
  }
}
