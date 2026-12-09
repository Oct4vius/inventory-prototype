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

/**
 * The signed-in user's questions to "Ask the data" (table ai_questions). The only write port:
 * RLS lets a user add and read only their own rows. Used for the rate limit and as an audit trail.
 */
export interface QuestionLog {
  /**
   * In one atomic step: reads when the signed-in user asked within the last `windowMinutes`
   * (oldest first) and stores `question` only if they asked fewer than `maxQuestions` times.
   * Returns the times read before storing, so the caller can tell whether it was stored.
   */
  reserve(question: string, limit: { maxQuestions: number; windowMinutes: number }): Promise<Date[]>;
}
