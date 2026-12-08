import type { DemandReader } from "@/data/ports";
import type { DemandStats, WeeklySales } from "@/domain/model";

/**
 * In-memory DemandReader for tests. Same behaviour as SupabaseDemandReader.
 * Give it one stats row per product (zeros for products that never sold), as the view does.
 */
export class FakeDemandReader implements DemandReader {
  constructor(
    private readonly stats: DemandStats[],
    private readonly weekly: WeeklySales[] = [],
  ) {}

  async listStats(): Promise<DemandStats[]> {
    return [...this.stats].sort((a, b) => a.sku.localeCompare(b.sku));
  }

  async getStats(sku: string): Promise<DemandStats | null> {
    return this.stats.find((s) => s.sku === sku) ?? null;
  }

  async weeklySales(sku: string): Promise<WeeklySales[]> {
    return this.weekly
      .filter((w) => w.sku === sku)
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  }
}
