import { beforeAll, describe, expect, it } from "vitest";
import type { SupplierReader } from "@/data/ports";
import { ProductSupplierOptionSchema, SupplierPoStatsSchema } from "@/domain/model";
import { UNKNOWN_SKU } from "./fixtures";

/** What every SupplierReader promises. */
export function describeSupplierReaderContract(
  name: string,
  makeReader: () => SupplierReader,
) {
  describe(`${name} (SupplierReader contract)`, () => {
    let reader: SupplierReader;
    beforeAll(() => {
      reader = makeReader();
    });

    it("lists valid supplier options, one per product and supplier", async () => {
      const options = await reader.listOptions();
      expect(options.length).toBeGreaterThan(0);
      for (const option of options) {
        expect(ProductSupplierOptionSchema.parse(option)).toEqual(option);
      }
      const pairs = options.map((o) => `${o.sku}|${o.supplierCode}`);
      expect(new Set(pairs).size).toBe(options.length);
    });

    it("filters options by sku", async () => {
      const all = await reader.listOptions();
      const sku = all[0].sku;
      expect(await reader.listOptions(sku)).toEqual(all.filter((o) => o.sku === sku));
      expect(await reader.listOptions(UNKNOWN_SKU)).toEqual([]);
    });

    it("lists valid PO stats, one row per supplier, covering every supplier with options", async () => {
      const stats = await reader.listPoStats();
      for (const row of stats) expect(SupplierPoStatsSchema.parse(row)).toEqual(row);

      const codes = stats.map((s) => s.code);
      expect(new Set(codes).size).toBe(codes.length);
      for (const option of await reader.listOptions()) {
        expect(codes).toContain(option.supplierCode);
      }
    });
  });
}
