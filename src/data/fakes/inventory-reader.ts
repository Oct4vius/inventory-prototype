import type { InventoryReader } from "@/data/ports";
import type { InventoryPosition, IsoDate } from "@/domain/model";

/** In-memory InventoryReader for tests. Same behaviour as SupabaseInventoryReader. */
export class FakeInventoryReader implements InventoryReader {
  constructor(private readonly positions: InventoryPosition[]) {}

  async listPositions(): Promise<InventoryPosition[]> {
    return [...this.positions].sort((a, b) => a.sku.localeCompare(b.sku));
  }

  async getPosition(sku: string): Promise<InventoryPosition | null> {
    return this.positions.find((p) => p.sku === sku) ?? null;
  }

  /** Latest snapshot date, like v_as_of (ISO dates sort as strings). */
  async getAsOf(): Promise<IsoDate | null> {
    const dates = this.positions.map((p) => p.asOf).sort();
    return dates.at(-1) ?? null;
  }
}
