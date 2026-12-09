import { cache } from "react";
import { BUSINESS_RULES } from "@/config/business-rules";
import { SupabaseDemandReader } from "@/data/supabase/demand-reader";
import { SupabaseInventoryReader } from "@/data/supabase/inventory-reader";
import { SupabaseProductReader } from "@/data/supabase/product-reader";
import { SupabasePurchaseOrderReader } from "@/data/supabase/purchase-order-reader";
import { SupabaseSupplierReader } from "@/data/supabase/supplier-reader";
import { createClient } from "@/lib/supabase/server";
import { createPriorityService } from "@/services/priority-service";
import { createProductService } from "@/services/product-service";
import type { CatalogReaders } from "@/services/product-contexts";

/**
 * Composition root: the only place that wires concrete implementations into the services.
 * The readers use the signed-in user's Supabase client, so every query goes through RLS.
 * Server only (it reads the session cookies). cache(): one set of services per request.
 *
 * Callers still check the session first (requireUser): this function does not.
 */
export const getServices = cache(async () => {
  const db = await createClient();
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
  };
});

export type Services = Awaited<ReturnType<typeof getServices>>;
