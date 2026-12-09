import { FakeDemandReader } from "@/data/fakes/demand-reader";
import { FakeInventoryReader } from "@/data/fakes/inventory-reader";
import { FakeProductReader } from "@/data/fakes/product-reader";
import { FakePurchaseOrderReader } from "@/data/fakes/purchase-order-reader";
import { FakeSupplierReader } from "@/data/fakes/supplier-reader";
import type { DemandStats } from "@/domain/model";
import type { CatalogReaders } from "./product-contexts";

/**
 * A four-product catalog for service tests, read through the in-memory fakes.
 * Every product sells d = 10 units/day (flat year over year) at $10 (cost $4).
 * S1 Supplier: 20-day lead time, never late on average, delay sd 2 days, MOQ 100.
 * - STOCKOUT: 30 on hand (3 days), no PO: runs out long before an order arrives.
 * - EXCESS: 2,000 on hand (200 days): 800 units over the 120-day limit.
 * - REORDER: 225 on hand (22.5 days), below its reorder point (~233) but an order
 *   today still lands before it runs out: an order to place, not a money risk.
 * - HEALTHY: 600 on hand (60 days) and one open PO, 7 days late.
 */
export const AS_OF = "2026-12-08";

const SKUS = ["EXCESS", "HEALTHY", "REORDER", "STOCKOUT"] as const;
const ON_HAND: Record<(typeof SKUS)[number], number> = { STOCKOUT: 30, EXCESS: 2000, REORDER: 225, HEALTHY: 600 };

const stats = (sku: string): DemandStats => ({
  sku,
  units28d: 280,
  units90d: 900,
  units90dYearAgo: 900,
  units365d: 3650,
  webUnits365d: 1000,
  dailySd90d: 0,
  firstSaleDate: "2025-01-01",
});

export function testCatalogReaders(overrides: { empty?: boolean } = {}): CatalogReaders {
  const skus = overrides.empty ? [] : SKUS;
  return {
    products: new FakeProductReader(
      skus.map((sku) => ({ sku, name: `${sku} product`, category: "Home", unitCost: 4, unitPrice: 10 })),
    ),
    demand: new FakeDemandReader(skus.map(stats), [
      { sku: "HEALTHY", weekStart: "2026-11-30", retailUnits: 50, webUnits: 20 },
      { sku: "HEALTHY", weekStart: "2026-11-23", retailUnits: 48, webUnits: 22 },
    ]),
    inventory: new FakeInventoryReader(skus.map((sku) => ({ sku, onHand: ON_HAND[sku], asOf: AS_OF }))),
    suppliers: new FakeSupplierReader(
      skus.map((sku) => ({ sku, supplierCode: "S1", unitCost: 4, moq: 100, leadTimeDays: 20 })),
      [
        {
          code: "S1",
          name: "S1 Supplier",
          country: "US",
          paymentTermsDays: 30,
          receivedCount: 20,
          onTimeCount: 18,
          avgDaysLate: 0,
          delaySdDays: 2,
          openCount: 1,
          openLateCount: 1,
        },
      ],
    ),
    purchaseOrders: new FakePurchaseOrderReader(
      overrides.empty
        ? []
        : [
            {
              poNumber: "PO-1",
              sku: "HEALTHY",
              supplierCode: "S1",
              qty: 300,
              unitCost: 4,
              orderedAt: "2026-11-01",
              expectedAt: "2026-12-01",
            },
          ],
    ),
  };
}
