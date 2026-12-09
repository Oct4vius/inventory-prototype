import { asOfSentence } from "./table";
import { describe, expect, it } from "vitest";
import { AI_RULES } from "@/config/ai";
import { FakeDemandReader } from "@/data/fakes/demand-reader";
import { addDays } from "@/domain/dates";
import { AS_OF, testCatalogReaders } from "@/services/test-catalog";
import { getSalesHistoryTool as tool } from "./get-sales-history";
import { unknownSkuNote } from "./inputs";
import { runTool, testToolServices } from "./test-services";

/** HEALTHY with `count` full weeks of sales, the last one ending the day before AS_OF (a Tuesday). */
async function servicesWithWeeks(count: number) {
  const readers = testCatalogReaders();
  const lastMonday = "2026-11-30";
  const weeks = Array.from({ length: count }, (_, i) => ({
    sku: "HEALTHY",
    weekStart: addDays(lastMonday, -7 * (count - 1 - i)),
    retailUnits: 10 + i,
    webUnits: 5,
  }));
  const stats = await readers.demand.listStats();
  return testToolServices({
    ...readers,
    demand: new FakeDemandReader(
      stats.map((s) =>
        s.sku === "HEALTHY" ? { ...s, firstSaleDate: "2025-01-06" } : s,
      ),
      weeks,
    ),
  });
}

describe("get_sales_history", () => {
  it("defaults to 26 weeks and upper-cases the SKU", () => {
    expect(tool.input.parse({ sku: "healthy" })).toEqual({
      sku: "HEALTHY",
      weeks: 26,
    });
  });

  it("rejects more weeks than the row cap", () => {
    expect(
      tool.input.safeParse({ sku: "HEALTHY", weeks: AI_RULES.maxToolRows + 1 })
        .success,
    ).toBe(false);
  });

  it("returns the full weeks from the product service, oldest first, with totals per week", async () => {
    const detail = (await testToolServices().products.getDetail("HEALTHY"))!;
    const output = await runTool(tool, { sku: "HEALTHY" });
    expect(output.tables).toHaveLength(1);
    expect(output.tables[0].rows).toEqual(
      detail.weeklySales.map((w) => ({
        week_start: w.weekStart,
        retail_units: w.retailUnits,
        web_units: w.webUnits,
        total_units: w.retailUnits + w.webUnits,
      })),
    );
    expect(output.tables[0].rows.map((r) => r.week_start)).toEqual([
      "2026-11-23",
      "2026-11-30",
    ]);
    expect(output.note).toBe(
      `${asOfSentence(AS_OF)} 2 of 2 full weeks of history shown.`,
    );
  });

  it("keeps the most recent weeks", async () => {
    const output = await runTool(
      tool,
      { sku: "HEALTHY", weeks: 3 },
      await servicesWithWeeks(10),
    );
    expect(output.tables[0].rows.map((r) => r.week_start)).toEqual([
      "2026-11-16",
      "2026-11-23",
      "2026-11-30",
    ]);
    expect(output.note).toContain("3 of 10 full weeks");
  });

  it("returns at most the row cap of weeks", async () => {
    const output = await runTool(
      tool,
      { sku: "HEALTHY", weeks: AI_RULES.maxToolRows },
      await servicesWithWeeks(60),
    );
    expect(output.tables[0].rows).toHaveLength(AI_RULES.maxToolRows);
    expect(output.tables[0].rows.at(-1)?.week_start).toBe("2026-11-30");
  });

  it("says so when there is no full week of sales", async () => {
    const output = await runTool(tool, { sku: "STOCKOUT" });
    expect(output.tables[0].rows).toEqual([]);
    expect(output.note).toContain("No full week of sales yet");
  });

  it("answers an unknown SKU with a note, not an error", async () => {
    expect(await runTool(tool, { sku: "NOPE" })).toEqual({
      tables: [],
      note: unknownSkuNote("NOPE"),
    });
  });
});
