import { beforeAll, describe, expect, it } from "vitest";
import type { InventoryReader } from "@/data/ports";
import { InventoryPositionSchema } from "@/domain/model";
import { UNKNOWN_SKU } from "./fixtures";

/** What every InventoryReader promises. */
export function describeInventoryReaderContract(
  name: string,
  makeReader: () => InventoryReader,
) {
  describe(`${name} (InventoryReader contract)`, () => {
    let reader: InventoryReader;
    beforeAll(() => {
      reader = makeReader();
    });

    it("lists valid positions, one per sku", async () => {
      const positions = await reader.listPositions();
      expect(positions.length).toBeGreaterThan(0);
      for (const position of positions) {
        expect(InventoryPositionSchema.parse(position)).toEqual(position);
      }
      expect(new Set(positions.map((p) => p.sku)).size).toBe(positions.length);
    });

    it("gets the position of one product, and null for an unknown sku", async () => {
      const [first] = await reader.listPositions();
      expect(await reader.getPosition(first.sku)).toEqual(first);
      expect(await reader.getPosition(UNKNOWN_SKU)).toBeNull();
    });

    it("uses the latest snapshot date as the reference date (null without inventory)", async () => {
      const dates = (await reader.listPositions()).map((p) => p.asOf).sort();
      expect(await reader.getAsOf()).toBe(dates.at(-1) ?? null);
    });
  });
}
