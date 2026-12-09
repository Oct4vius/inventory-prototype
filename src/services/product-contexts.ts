import type { BusinessRules } from "@/config/business-rules";
import type {
  DemandReader,
  InventoryReader,
  ProductReader,
  PurchaseOrderReader,
  SupplierReader,
} from "@/data/ports";
import type { ProductContext } from "@/domain/contracts";
import type { DemandStats, IsoDate } from "@/domain/model";
import { assembleProductContexts } from "@/domain/product-context";

/** The readers a whole-catalog snapshot needs. Injected: Supabase in the app, fakes in tests. */
export type CatalogReaders = {
  products: ProductReader;
  demand: DemandReader;
  inventory: InventoryReader;
  suppliers: SupplierReader;
  purchaseOrders: PurchaseOrderReader;
};

/** Every product judged against one reference date. */
export type CatalogSnapshot = {
  asOf: IsoDate;
  contexts: ProductContext[];
  /** Raw sales aggregates (yearly units, channel mix), one per product that has a row. */
  demandStats: DemandStats[];
};

/**
 * Reads the whole catalog in parallel (a few hundred rows: SQL views do the heavy lifting)
 * and assembles one ProductContext per product. null when there is no inventory data yet.
 */
export async function loadCatalog(readers: CatalogReaders, rules: BusinessRules): Promise<CatalogSnapshot | null> {
  const [asOf, products, demandStats, positions, options, openPOs, supplierStats] = await Promise.all([
    readers.inventory.getAsOf(),
    readers.products.list(),
    readers.demand.listStats(),
    readers.inventory.listPositions(),
    readers.suppliers.listOptions(),
    readers.purchaseOrders.listOpen(),
    readers.suppliers.listPoStats(),
  ]);
  if (asOf === null) return null;

  const contexts = assembleProductContexts(
    { asOf, products, demandStats, positions, options, openPOs, supplierStats },
    rules,
  );
  return { asOf, contexts, demandStats };
}
