import { asOfSentence } from "./table";
import { describe, expect, it } from "vitest";
import { AI_RULES } from "@/config/ai";
import { AS_OF, testCatalogReaders } from "@/services/test-catalog";
import { findProductsTool as tool } from "./find-products";
import { NO_DATA_NOTE } from "./table";
import { runTool, testToolServices } from "./test-services";

describe("find_products", () => {
  it("defaults to every product by revenue, up to the default limit", () => {
    expect(tool.input.parse({})).toEqual({
      sortBy: "revenue",
      limit: AI_RULES.defaultToolRows,
    });
  });

  it("validates the class, the sort order and the limit", () => {
    expect(tool.input.safeParse({ abcClass: "D" }).success).toBe(false);
    expect(tool.input.safeParse({ sortBy: "price" }).success).toBe(false);
    expect(
      tool.input.safeParse({ limit: AI_RULES.maxToolRows + 1 }).success,
    ).toBe(false);
  });

  it("returns the catalog service's summaries, row for row", async () => {
    const filter = tool.input.parse({ sortBy: "daysOfCover" });
    const list = (await testToolServices().catalog.listProducts(filter))!;
    const output = await runTool(tool, { sortBy: "daysOfCover" });
    expect(output.tables[0].rows).toEqual(
      list.products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        abc_class: p.abcClass,
        on_hand: p.onHand,
        days_of_cover: p.daysOfCover,
        forecast_units_per_day: p.dailyUnits,
        units_last_365d: p.units365d,
        revenue_last_365d_usd: p.revenue365dUsd,
        needs_reorder: p.needsReorder ? "Yes" : "No",
      })),
    );
    expect(output.tables[0].rows.map((r) => r.sku)).toEqual([
      "STOCKOUT",
      "REORDER",
      "HEALTHY",
      "EXCESS",
    ]);
    expect(output.note).toBe(
      `${asOfSentence(AS_OF)} Matched 4 products; showing 4, sorted by days of cover, lowest first (products with no demand last).`,
    );
  });

  it("passes the filters to the service and reports matched vs shown", async () => {
    const output = await runTool(tool, {
      query: "out",
      category: "home",
      abcClass: "A",
      limit: 1,
    });
    expect(output.tables[0].rows.map((r) => r.sku)).toEqual(["STOCKOUT"]);
    const capped = await runTool(tool, { limit: 2 });
    expect(capped.tables[0].rows).toHaveLength(2);
    expect(capped.note).toContain("Matched 4 products; showing 2");
  });

  it("lists the categories when nothing matches", async () => {
    const output = await runTool(tool, { category: "Garden" });
    expect(output.tables[0].rows).toEqual([]);
    expect(output.note).toBe(
      `${asOfSentence(AS_OF)} No product matches these filters. The categories are: Home.`,
    );
  });

  it("says so when there is no data", async () => {
    const output = await runTool(
      tool,
      {},
      testToolServices(testCatalogReaders({ empty: true })),
    );
    expect(output).toEqual({ tables: [], note: NO_DATA_NOTE });
  });
});
