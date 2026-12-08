import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { SeedEnv } from "./env";
import type { SeedData } from "./generate";

/** Rows per insert request: big enough to be fast, small enough for the API's request limit. */
const BATCH_SIZE = 5000;

type SeedClient = SupabaseClient<Database>;
type TableName = keyof Database["public"]["Tables"];
type Result = PromiseLike<{ error: { message: string } | null }>;

/** Admin client: the secret key bypasses RLS. Used only by this script, never by the app. */
export function createSeedClient(env: SeedEnv): SeedClient {
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function check(label: string, request: Result): Promise<void> {
  const { error } = await request;
  if (error) throw new Error(`${label} failed: ${error.message}`);
}

/** Children before parents, so foreign keys never block a delete. */
const DELETE_ORDER: [TableName, string][] = [
  ["purchase_orders", "po_number"],
  ["sales_daily", "sku"],
  ["inventory", "sku"],
  ["product_suppliers", "sku"],
  ["products", "sku"],
  ["suppliers", "code"],
];

async function clearTables(client: SeedClient): Promise<void> {
  for (const [table, key] of DELETE_ORDER) {
    // supabase-js refuses a delete without a filter; "key is not empty" matches every row.
    await check(`Deleting ${table}`, client.from(table).delete().neq(key, ""));
  }
}

async function insertInBatches<T>(label: string, rows: T[], insert: (batch: T[]) => Result): Promise<void> {
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    await check(`Inserting ${label}`, insert(rows.slice(i, i + BATCH_SIZE)));
  }
}

/** Replaces all business data. Re-runnable: it always starts from empty tables. */
export async function writeSeedData(client: SeedClient, data: SeedData): Promise<void> {
  await clearTables(client);
  // Parents before children.
  await insertInBatches("suppliers", data.suppliers, (b) => client.from("suppliers").insert(b));
  await insertInBatches("products", data.products, (b) => client.from("products").insert(b));
  await insertInBatches("product_suppliers", data.productSuppliers, (b) => client.from("product_suppliers").insert(b));
  await insertInBatches("inventory", data.inventory, (b) => client.from("inventory").insert(b));
  await insertInBatches("purchase_orders", data.purchaseOrders, (b) => client.from("purchase_orders").insert(b));
  await insertInBatches("sales_daily", data.salesDaily, (b) => client.from("sales_daily").insert(b));
}

/** Creates the test login, or resets its password if it already exists. */
export async function ensureTestUser(client: SeedClient, email: string, password: string): Promise<"created" | "updated"> {
  const { data, error } = await client.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error(`Listing users failed: ${error.message}`);

  const existing = data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
  if (existing) {
    await check("Updating the test user", client.auth.admin.updateUserById(existing.id, { password, email_confirm: true }));
    return "updated";
  }
  await check("Creating the test user", client.auth.admin.createUser({ email, password, email_confirm: true }));
  return "created";
}
