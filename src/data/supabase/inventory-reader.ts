import type { SupabaseClient } from "@supabase/supabase-js";
import type { InventoryReader } from "@/data/ports";
import {
  type InventoryPosition,
  InventoryPositionSchema,
  type IsoDate,
  IsoDateSchema,
} from "@/domain/model";
import type { Database, Tables } from "@/lib/database.types";
import { mapRow, mapRows } from "./map-result";

function toPosition(row: Tables<"inventory">): InventoryPosition {
  return InventoryPositionSchema.parse({ sku: row.sku, onHand: row.on_hand, asOf: row.as_of });
}

export class SupabaseInventoryReader implements InventoryReader {
  constructor(private readonly db: SupabaseClient<Database>) {}

  /** One snapshot per product (~200), well under the API's 1000-row cap. Ordered by sku. */
  async listPositions(): Promise<InventoryPosition[]> {
    const result = await this.db.from("inventory").select("*").order("sku");
    return mapRows("inventory", result, toPosition);
  }

  async getPosition(sku: string): Promise<InventoryPosition | null> {
    const result = await this.db.from("inventory").select("*").eq("sku", sku).maybeSingle();
    return mapRow("inventory position", result, toPosition);
  }

  /** v_as_of is max(as_of): always exactly one row, with null when inventory is empty. */
  async getAsOf(): Promise<IsoDate | null> {
    const result = await this.db.from("v_as_of").select("as_of").single();
    return mapRow("as-of date", result, (row) => IsoDateSchema.nullable().parse(row.as_of));
  }
}
