import { cache } from "react";
import { AnthropicModelClient } from "@/ai/anthropic-client";
import { createAskService } from "@/ai/ask";
import { AI_TOOLS } from "@/ai/tools";
import { AI_RULES } from "@/config/ai";
import { BUSINESS_RULES } from "@/config/business-rules";
import { SupabaseDemandReader } from "@/data/supabase/demand-reader";
import { SupabaseInventoryReader } from "@/data/supabase/inventory-reader";
import { SupabaseProductReader } from "@/data/supabase/product-reader";
import { SupabasePurchaseOrderReader } from "@/data/supabase/purchase-order-reader";
import { SupabaseQuestionLog } from "@/data/supabase/question-log";
import { SupabaseSupplierReader } from "@/data/supabase/supplier-reader";
import { getAnthropicApiKey } from "@/lib/server-env";
import { createClient } from "@/lib/supabase/server";
import { createCatalogService } from "@/services/catalog-service";
import { createPriorityService } from "@/services/priority-service";
import { createProductService } from "@/services/product-service";
import type { CatalogReaders } from "@/services/product-contexts";
import { createQuestionQuota } from "@/services/question-quota";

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
    catalog: createCatalogService(deps),
  };
});

export type Services = Awaited<ReturnType<typeof getServices>>;

/**
 * "Ask the data": the tool loop (Claude + the read-only tools over the services above) and the
 * per-user rate limit. Separate from getServices so only the AI route needs the Anthropic key:
 * it is read here, on first use, never at import time. The question log uses the user's
 * session, so RLS scopes the rate limit to the signed-in user.
 *
 * Callers still check the session first (getCurrentUser): this function does not.
 */
export const getAskServices = cache(async () => {
  const [services, db] = await Promise.all([getServices(), createClient()]);
  return {
    ask: createAskService({
      model: new AnthropicModelClient({ apiKey: getAnthropicApiKey() }),
      tools: AI_TOOLS,
      services,
      rules: AI_RULES,
    }),
    quota: createQuestionQuota({ log: new SupabaseQuestionLog(db), rules: AI_RULES, now: () => new Date() }),
  };
});

export type AskServices = Awaited<ReturnType<typeof getAskServices>>;
