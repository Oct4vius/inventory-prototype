import { existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe } from "vitest";
import { z } from "zod";
import { SupabaseDemandReader } from "@/data/supabase/demand-reader";
import { SupabaseInventoryReader } from "@/data/supabase/inventory-reader";
import { SupabaseProductReader } from "@/data/supabase/product-reader";
import { SupabasePurchaseOrderReader } from "@/data/supabase/purchase-order-reader";
import { SupabaseSupplierReader } from "@/data/supabase/supplier-reader";
import type { Database } from "@/lib/database.types";
import { getPublicEnv } from "@/lib/env";
import { describeDemandReaderContract } from "./demand-reader.contract";
import { describeInventoryReaderContract } from "./inventory-reader.contract";
import { describeProductReaderContract } from "./product-reader.contract";
import { describePurchaseOrderReaderContract } from "./purchase-order-reader.contract";
import { describeSupplierReaderContract } from "./supplier-reader.contract";

/**
 * The same contract suites as fakes.test.ts, against the real database and the seeded data.
 * Opt-in (needs the local stack, the seed and .env.local):
 *   bash:       RUN_DB_TESTS=1 npm test
 *   PowerShell: $env:RUN_DB_TESTS='1'; npm test
 * Signs in as the seed user with the publishable key: a real user session, so RLS applies.
 */
describe.skipIf(process.env.RUN_DB_TESTS !== "1")("Supabase readers on the seeded database", () => {
  let db: SupabaseClient<Database>;

  beforeAll(async () => {
    if (existsSync(".env.local")) process.loadEnvFile(".env.local");
    const env = getPublicEnv();
    const user = z
      .object({ SEED_USER_EMAIL: z.email(), SEED_USER_PASSWORD: z.string().min(1) })
      .parse(process.env);

    // No session persistence or refresh timer: a test process has no storage and must exit.
    db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await db.auth.signInWithPassword({
      email: user.SEED_USER_EMAIL,
      password: user.SEED_USER_PASSWORD,
    });
    if (error) throw new Error("Sign-in as the seed user failed", { cause: error });
  });

  afterAll(async () => {
    await db?.auth.signOut();
  });

  // Factories run in each suite's beforeAll, after the sign-in above.
  describeProductReaderContract("SupabaseProductReader", () => new SupabaseProductReader(db));
  describeDemandReaderContract("SupabaseDemandReader", () => ({
    demand: new SupabaseDemandReader(db),
    products: new SupabaseProductReader(db),
  }));
  describeInventoryReaderContract("SupabaseInventoryReader", () => new SupabaseInventoryReader(db));
  describeSupplierReaderContract("SupabaseSupplierReader", () => new SupabaseSupplierReader(db));
  describePurchaseOrderReaderContract(
    "SupabasePurchaseOrderReader",
    () => new SupabasePurchaseOrderReader(db),
  );
});
