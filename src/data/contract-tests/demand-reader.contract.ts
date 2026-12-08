import { beforeAll, describe, expect, it } from "vitest";
import type { DemandReader, ProductReader } from "@/data/ports";
import { DemandStatsSchema, WeeklySalesSchema } from "@/domain/model";
import { UNKNOWN_SKU } from "./fixtures";

/**
 * What every DemandReader promises. Needs a ProductReader over the same data to check
 * "one row per product, including products that never sold".
 */
export function describeDemandReaderContract(
  name: string,
  makeReaders: () => { demand: DemandReader; products: ProductReader },
) {
  describe(`${name} (DemandReader contract)`, () => {
    let demand: DemandReader;
    let products: ProductReader;
    beforeAll(() => {
      ({ demand, products } = makeReaders());
    });

    it("lists valid stats, exactly one row per product", async () => {
      const stats = await demand.listStats();
      expect(stats.length).toBeGreaterThan(0);
      for (const row of stats) expect(DemandStatsSchema.parse(row)).toEqual(row);

      const statSkus = stats.map((s) => s.sku).sort();
      const productSkus = (await products.list()).map((p) => p.sku).sort();
      expect(statSkus).toEqual(productSkus);
    });

    it("gets the stats of one product, and null for an unknown sku", async () => {
      const [first] = await demand.listStats();
      expect(await demand.getStats(first.sku)).toEqual(first);
      expect(await demand.getStats(UNKNOWN_SKU)).toBeNull();
    });

    it("returns weekly sales of one product, oldest week first", async () => {
      const sold = (await demand.listStats()).find((s) => s.firstSaleDate !== null);
      expect(sold).toBeDefined();

      const weeks = await demand.weeklySales(sold!.sku);
      expect(weeks.length).toBeGreaterThan(0);
      for (const week of weeks) {
        expect(WeeklySalesSchema.parse(week)).toEqual(week);
        expect(week.sku).toBe(sold!.sku);
      }
      const starts = weeks.map((w) => w.weekStart);
      expect(starts).toEqual([...new Set(starts)].sort());
    });

    it("returns no weekly sales for an unknown sku", async () => {
      expect(await demand.weeklySales(UNKNOWN_SKU)).toEqual([]);
    });
  });
}
