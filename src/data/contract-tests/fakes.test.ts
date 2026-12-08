import { describe, expect, it } from "vitest";
import { FakeDemandReader } from "@/data/fakes/demand-reader";
import { FakeInventoryReader } from "@/data/fakes/inventory-reader";
import { FakeProductReader } from "@/data/fakes/product-reader";
import { FakePurchaseOrderReader } from "@/data/fakes/purchase-order-reader";
import { FakeSupplierReader } from "@/data/fakes/supplier-reader";
import { describeDemandReaderContract } from "./demand-reader.contract";
import * as data from "./fixtures";
import { describeInventoryReaderContract } from "./inventory-reader.contract";
import { describeProductReaderContract } from "./product-reader.contract";
import { describePurchaseOrderReaderContract } from "./purchase-order-reader.contract";
import { describeSupplierReaderContract } from "./supplier-reader.contract";

// The same contract suites run against the Supabase readers in supabase.db.test.ts:
// a fake can stand in for the real implementation (Liskov substitution).

describeProductReaderContract("FakeProductReader", () => new FakeProductReader(data.products));

describeDemandReaderContract("FakeDemandReader", () => ({
  demand: new FakeDemandReader(data.demandStats, data.weeklySales),
  products: new FakeProductReader(data.products),
}));

describeInventoryReaderContract("FakeInventoryReader", () => new FakeInventoryReader(data.positions));

describeSupplierReaderContract(
  "FakeSupplierReader",
  () => new FakeSupplierReader(data.supplierOptions, data.supplierPoStats),
);

describePurchaseOrderReaderContract(
  "FakePurchaseOrderReader",
  () => new FakePurchaseOrderReader(data.openPurchaseOrders),
);

// Promises the seeded database cannot exercise, checked on the fakes only.
describe("fake edge cases", () => {
  it("has no reference date without inventory", async () => {
    expect(await new FakeInventoryReader([]).getAsOf()).toBeNull();
  });

  it("breaks ties on the expected date by PO number", async () => {
    const orders = await new FakePurchaseOrderReader(data.openPurchaseOrders).listOpen();
    expect(orders.map((po) => po.poNumber)).toEqual(["PO-0001", "PO-0002", "PO-0003"]);
  });
});
