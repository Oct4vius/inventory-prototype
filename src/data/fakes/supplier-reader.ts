import type { SupplierReader } from "@/data/ports";
import type { ProductSupplierOption, SupplierPoStats } from "@/domain/model";

/**
 * In-memory SupplierReader for tests. Same behaviour as SupabaseSupplierReader.
 * Give it one stats row per supplier (zero counts for suppliers without POs), as the view does.
 */
export class FakeSupplierReader implements SupplierReader {
  constructor(
    private readonly options: ProductSupplierOption[],
    private readonly poStats: SupplierPoStats[],
  ) {}

  async listOptions(sku?: string): Promise<ProductSupplierOption[]> {
    return this.options
      .filter((o) => sku === undefined || o.sku === sku)
      .sort(
        (a, b) => a.sku.localeCompare(b.sku) || a.supplierCode.localeCompare(b.supplierCode),
      );
  }

  async listPoStats(): Promise<SupplierPoStats[]> {
    return [...this.poStats].sort((a, b) => a.code.localeCompare(b.code));
  }
}
