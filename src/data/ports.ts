import type {
  DemandStats,
  InventoryPosition,
  IsoDate,
  OpenPurchaseOrder,
  Product,
  ProductSupplierOption,
  SupplierPoStats,
  WeeklySales,
} from "@/domain/model";

/**
 * Repository interfaces (ports). Small and focused (interface segregation):
 * a service asks only for the readers it needs. Supabase implementations live in
 * ./supabase, in-memory fakes for tests in ./fakes; both satisfy the same contract.
 * All reads go through the signed-in user's session, so RLS applies.
 */

export interface ProductReader {
  /** Ordered by sku. */
  list(): Promise<Product[]>;
  getBySku(sku: string): Promise<Product | null>;
}

export interface DemandReader {
  /** One row per product, including products that never sold. Ordered by sku. */
  listStats(): Promise<DemandStats[]>;
  getStats(sku: string): Promise<DemandStats | null>;
  /** Oldest week first. */
  weeklySales(sku: string): Promise<WeeklySales[]>;
}

export interface InventoryReader {
  /** Ordered by sku. */
  listPositions(): Promise<InventoryPosition[]>;
  getPosition(sku: string): Promise<InventoryPosition | null>;
  /** Reference date for every calculation; null when there is no inventory data. */
  getAsOf(): Promise<IsoDate | null>;
}

export interface SupplierReader {
  /** All supplier options, or only those for one product. Ordered by sku, then supplier code. */
  listOptions(sku?: string): Promise<ProductSupplierOption[]>;
  /** One row per supplier, including suppliers without POs. Ordered by supplier code. */
  listPoStats(): Promise<SupplierPoStats[]>;
}

export interface PurchaseOrderReader {
  /** Open POs only, oldest expected date first. */
  listOpen(filter?: { sku?: string; supplierCode?: string }): Promise<OpenPurchaseOrder[]>;
}
