import { beforeAll, describe, expect, it } from "vitest";
import type { PurchaseOrderReader } from "@/data/ports";
import { OpenPurchaseOrderSchema } from "@/domain/model";
import { UNKNOWN_SKU } from "./fixtures";

/** What every PurchaseOrderReader promises. */
export function describePurchaseOrderReaderContract(
  name: string,
  makeReader: () => PurchaseOrderReader,
) {
  describe(`${name} (PurchaseOrderReader contract)`, () => {
    let reader: PurchaseOrderReader;
    beforeAll(() => {
      reader = makeReader();
    });

    it("lists valid open POs, oldest expected date first", async () => {
      const orders = await reader.listOpen();
      expect(orders.length).toBeGreaterThan(0);
      for (const po of orders) expect(OpenPurchaseOrderSchema.parse(po)).toEqual(po);
      expect(new Set(orders.map((po) => po.poNumber)).size).toBe(orders.length);

      const expected = orders.map((po) => po.expectedAt);
      expect(expected).toEqual([...expected].sort());
    });

    it("filters by sku, by supplier, or both, keeping the order", async () => {
      const all = await reader.listOpen();
      const { sku, supplierCode } = all[0];

      expect(await reader.listOpen({ sku })).toEqual(all.filter((po) => po.sku === sku));
      expect(await reader.listOpen({ supplierCode })).toEqual(
        all.filter((po) => po.supplierCode === supplierCode),
      );
      expect(await reader.listOpen({ sku, supplierCode })).toEqual(
        all.filter((po) => po.sku === sku && po.supplierCode === supplierCode),
      );
    });

    it("returns nothing for an unknown sku", async () => {
      expect(await reader.listOpen({ sku: UNKNOWN_SKU })).toEqual([]);
    });
  });
}
