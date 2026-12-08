import type { ProductReader } from "@/data/ports";
import type { Product } from "@/domain/model";

/** In-memory ProductReader for tests. Same behaviour as SupabaseProductReader. */
export class FakeProductReader implements ProductReader {
  constructor(private readonly products: Product[]) {}

  async list(): Promise<Product[]> {
    return [...this.products].sort((a, b) => a.sku.localeCompare(b.sku));
  }

  async getBySku(sku: string): Promise<Product | null> {
    return this.products.find((p) => p.sku === sku) ?? null;
  }
}
