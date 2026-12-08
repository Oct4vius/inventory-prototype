import { beforeAll, describe, expect, it } from "vitest";
import type { ProductReader } from "@/data/ports";
import { ProductSchema } from "@/domain/model";
import { UNKNOWN_SKU } from "./fixtures";

/**
 * What every ProductReader promises, whatever the storage. Assertions only use the
 * data the reader returns, so the same suite runs on the fake and on the seeded database.
 * The factory is called in beforeAll, after any async setup (e.g. signing in).
 */
export function describeProductReaderContract(
  name: string,
  makeReader: () => ProductReader,
) {
  describe(`${name} (ProductReader contract)`, () => {
    let reader: ProductReader;
    beforeAll(() => {
      reader = makeReader();
    });

    it("lists valid products, one per sku", async () => {
      const products = await reader.list();
      expect(products.length).toBeGreaterThan(0);
      for (const product of products) expect(ProductSchema.parse(product)).toEqual(product);
      expect(new Set(products.map((p) => p.sku)).size).toBe(products.length);
    });

    it("gets a product by sku", async () => {
      const [first] = await reader.list();
      expect(await reader.getBySku(first.sku)).toEqual(first);
    });

    it("returns null for an unknown sku", async () => {
      expect(await reader.getBySku(UNKNOWN_SKU)).toBeNull();
    });
  });
}
