/**
 * npm run seed: generates the dataset and replaces everything in the database the env points to.
 * Logs counts, revenue and timing only: never keys, passwords or emails.
 */
import { formatUsd } from "@/lib/format";
import { annualRevenueBySku } from "@/domain/abc";
import { aggregateDemand, toProduct } from "./aggregate";
import { getSeedEnv } from "./env";
import { generate, SEED } from "./generate";
import { createSeedClient, ensureTestUser, writeSeedData } from "./write";

async function main(): Promise<void> {
  const started = Date.now();
  const env = getSeedEnv();

  const data = generate({ asOf: env.asOf, seed: SEED });
  const demand = aggregateDemand(data.products.map((p) => p.sku), data.salesDaily, env.asOf);
  const revenue = Object.values(annualRevenueBySku(data.products.map(toProduct), [...demand.values()])).reduce((sum, r) => sum + r, 0);
  console.log(`Generated data as of ${env.asOf} (seed ${SEED}) in ${Date.now() - started} ms`);

  const client = createSeedClient(env);
  await writeSeedData(client, data);
  const user = await ensureTestUser(client, env.SEED_USER_EMAIL, env.SEED_USER_PASSWORD);

  console.table({
    suppliers: data.suppliers.length,
    products: data.products.length,
    product_suppliers: data.productSuppliers.length,
    sales_daily: data.salesDaily.length,
    inventory: data.inventory.length,
    purchase_orders: data.purchaseOrders.length,
  });
  console.log(`Revenue, last 365 days: ${formatUsd(revenue)}`);
  console.log(`Test user ${user}. Done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Seed failed");
  process.exitCode = 1;
});
