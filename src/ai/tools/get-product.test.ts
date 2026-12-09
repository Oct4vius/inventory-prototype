import { asOfSentence } from "./table";
import { describe, expect, it } from "vitest";
import { FakeSupplierReader } from "@/data/fakes/supplier-reader";
import {
  lostMarginFactor,
  purchaseCostFactor,
} from "@/domain/recommendation/factors";
import { AS_OF, testCatalogReaders } from "@/services/test-catalog";
import { getProductTool as tool } from "./get-product";
import { unknownSkuNote } from "./inputs";
import { runTool, tableByTitle, testToolServices } from "./test-services";

const detailOf = async (sku: string) =>
  (await testToolServices().products.getDetail(sku))!;

describe("get_product input", () => {
  it("trims and upper-cases the SKU", () => {
    expect(tool.input.parse({ sku: "  sku-0001 " })).toEqual({
      sku: "SKU-0001",
    });
  });

  it("rejects anything that is not a SKU", () => {
    for (const sku of [
      "",
      "a b",
      "SKU'; drop table products",
      "X".repeat(33),
    ]) {
      expect(tool.input.safeParse({ sku }).success).toBe(false);
    }
  });
});

describe("get_product", () => {
  it("returns the product's figures from the product service", async () => {
    const detail = await detailOf("STOCKOUT");
    const output = await runTool(tool, { sku: "stockout" });
    expect(tableByTitle(output, "Product").rows).toEqual([
      {
        sku: "STOCKOUT",
        name: "STOCKOUT product",
        category: "Home",
        abc_class: detail.abcClass,
        unit_price_usd: 10,
        standard_cost_usd: 4,
        on_hand: 30,
        days_of_cover: detail.daysOfCover,
        forecast_units_per_day: detail.demand.dailyUnits,
        yoy_change: detail.trendChange,
        web_share: detail.webShare,
        units_last_365d: 3650,
        new_product: "No",
        as_of: AS_OF,
      },
    ]);
    expect(output.note).toContain(`${asOfSentence(AS_OF)}`);
  });

  it("returns the reorder recommendation and its explanation verbatim", async () => {
    const { recommendation } = await detailOf("STOCKOUT");
    const chosen = recommendation.chosen!;
    const output = await runTool(tool, { sku: "STOCKOUT" });
    expect(tableByTitle(output, "Reorder recommendation").rows).toEqual([
      {
        needs_reorder: "Yes",
        supplier: "S1 Supplier",
        supplier_code: "S1",
        order_qty: chosen.orderQty,
        order_cost_usd: chosen.orderCostUsd,
        expected_arrival: chosen.expectedArrival,
        safety_stock: recommendation.safetyStock,
        reorder_point: recommendation.reorderPoint,
        on_order: 0,
      },
    ]);
    expect(tableByTitle(output, "Why (domain explanation)").rows).toEqual(
      recommendation.reasoning.map((explanation) => ({ explanation })),
    );
  });

  it("lists every supplier option with its cost lines read by factor key", async () => {
    const { recommendation } = await detailOf("STOCKOUT");
    const option = recommendation.options[0];
    const cost = (key: string) =>
      option.costs.find((c) => c.factorKey === key)!.usd;
    const table = tableByTitle(
      await runTool(tool, { sku: "STOCKOUT" }),
      "Supplier options",
    );
    expect(table.columns.map((c) => c.key)).toEqual(
      expect.arrayContaining([
        "cost_purchase_cost_usd",
        "cost_lost_margin_usd",
        "total_expected_cost_usd",
      ]),
    );
    expect(table.rows).toEqual([
      {
        supplier: "S1 Supplier",
        supplier_code: "S1",
        unit_cost_usd: option.unitCost,
        moq: option.moq,
        order_qty: option.orderQty,
        order_cost_usd: option.orderCostUsd,
        expected_arrival: option.expectedArrival,
        on_time_rate: option.reliability.onTimeRate,
        avg_days_late: option.reliability.avgDaysLate,
        comparison_qty: option.comparisonQty,
        cost_purchase_cost_usd: cost(purchaseCostFactor.key),
        cost_lost_margin_usd: cost(lostMarginFactor.key),
        total_expected_cost_usd: option.totalCostUsd,
        recommended: "Yes",
      },
    ]);
  });

  it("returns the risk findings and the stock-out projection", async () => {
    const detail = await detailOf("STOCKOUT");
    const output = await runTool(tool, { sku: "STOCKOUT" });
    expect(tableByTitle(output, "Risk findings").rows).toEqual(
      detail.findings.map((f) => ({
        reason: f.label,
        severity: f.tone,
        impact_usd: f.impactUsd,
        impact_label: f.impactLabel,
        summary: f.summary,
      })),
    );
    expect(tableByTitle(output, "Stock-out projection").rows).toEqual([
      {
        stockout_date: detail.projection.stockoutDate,
        next_arrival_date: detail.projection.nextArrivalDate,
        next_arrival_source: "An order placed today with S1 Supplier",
        gap_days: detail.projection.gapDays,
        units_short: detail.projection.unitsShort,
        revenue_at_risk_usd: detail.projection.revenueAtRiskUsd,
      },
    ]);
    // No open PO: no empty table, a plain fact instead.
    expect(output.tables.map((t) => t.title)).not.toContain(
      "Open purchase orders",
    );
    expect(output.note).toContain("No open purchase orders.");
  });

  it("lists open purchase orders with their estimated arrival and days late", async () => {
    const output = await runTool(tool, { sku: "HEALTHY" });
    expect(tableByTitle(output, "Open purchase orders").rows).toEqual([
      {
        po_number: "PO-1",
        supplier: "S1 Supplier",
        qty: 300,
        unit_cost_usd: 4,
        ordered_at: "2026-11-01",
        expected_at: "2026-12-01",
        estimated_arrival: AS_OF,
        days_late: 7,
      },
    ]);
    expect(
      tableByTitle(output, "Stock-out projection").rows[0].next_arrival_source,
    ).toBe("Open PO PO-1 from S1 Supplier");
  });

  it("says so when nothing is flagged", async () => {
    const output = await runTool(tool, { sku: "REORDER" });
    expect(output.tables.map((t) => t.title)).not.toContain("Risk findings");
    expect(output.note).toContain("No risk findings");
  });

  it("handles a product with no supplier on file", async () => {
    const readers = testCatalogReaders();
    const noOptions = {
      ...readers,
      suppliers: new FakeSupplierReader(
        [],
        await readers.suppliers.listPoStats(),
      ),
    };
    const output = await runTool(
      tool,
      { sku: "STOCKOUT" },
      testToolServices(noOptions),
    );
    expect(
      tableByTitle(output, "Reorder recommendation").rows[0],
    ).toMatchObject({
      needs_reorder: "No",
      supplier: null,
      supplier_code: null,
      order_qty: null,
      order_cost_usd: null,
      expected_arrival: null,
    });
    expect(tableByTitle(output, "Why (domain explanation)").rows).toEqual([
      { explanation: "No supplier on file for this product." },
    ]);
    expect(output.tables.map((t) => t.title)).not.toContain("Supplier options");
  });

  it("answers an unknown SKU with a note, not an error", async () => {
    expect(await runTool(tool, { sku: "nope" })).toEqual({
      tables: [],
      note: unknownSkuNote("NOPE"),
    });
  });
});
