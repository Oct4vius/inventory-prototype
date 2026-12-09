import type { SupabaseClient } from "@supabase/supabase-js";
import { BUSINESS_RULES } from "@/config/business-rules";
import { SupabaseDemandReader } from "@/data/supabase/demand-reader";
import { SupabaseInventoryReader } from "@/data/supabase/inventory-reader";
import { SupabaseProductReader } from "@/data/supabase/product-reader";
import { SupabasePurchaseOrderReader } from "@/data/supabase/purchase-order-reader";
import { SupabaseSupplierReader } from "@/data/supabase/supplier-reader";
import type { Database } from "@/lib/database.types";
import { createCatalogService } from "@/services/catalog-service";
import { createPriorityService } from "@/services/priority-service";
import { createProductService } from "@/services/product-service";
import type { CatalogReaders } from "@/services/product-contexts";

/**
 * The read services over one Supabase client (a signed-in user's, so RLS applies). Shared by the
 * composition root (the app) and the eval runner, so both use exactly the same wiring.
 */
export function createAppServices(db: SupabaseClient<Database>) {
  const readers: CatalogReaders = {
    products: new SupabaseProductReader(db),
    demand: new SupabaseDemandReader(db),
    inventory: new SupabaseInventoryReader(db),
    suppliers: new SupabaseSupplierReader(db),
    purchaseOrders: new SupabasePurchaseOrderReader(db),
  };
  const deps = { readers, rules: BUSINESS_RULES };
  return {
    priorities: createPriorityService(deps),
    products: createProductService(deps),
    catalog: createCatalogService(deps),
  };
}

export type AppServices = ReturnType<typeof createAppServices>;
