import { asOfSentence } from "./table";
import { describe, expect, it } from "vitest";
import { AI_RULES } from "@/config/ai";
import { AS_OF, testCatalogReaders } from "@/services/test-catalog";
import { listOrdersToPlaceTool as tool } from "./list-orders-to-place";
import { NO_DATA_NOTE } from "./table";
import {
  runTool,
  tableByTitle,
  testToolServices,
  withOverview,
} from "./test-services";

const overview = () => testToolServices().priorities.getOverview();

describe("list_orders_to_place", () => {
  it("lists the routine reorders exactly as the service computes them", async () => {
    const { ordersToPlace } = await overview();
    expect(ordersToPlace.map((o) => o.sku)).toEqual(["REORDER"]);
    const output = await runTool(tool, {});
    expect(tableByTitle(output, "Orders to place today").rows).toEqual(
      ordersToPlace.map((o) => ({
        sku: o.sku,
        name: o.name,
        category: o.category,
        days_of_cover: o.daysOfCover,
        order_qty: o.orderQty,
        supplier: o.supplierName,
        supplier_code: o.supplierCode,
        order_cost_usd: o.orderCostUsd,
        expected_arrival: o.expectedArrival,
      })),
    );
    expect(tableByTitle(output, "Totals").rows).toEqual([
      {
        as_of: AS_OF,
        orders: 1,
        total_order_cost_usd: ordersToPlace[0].orderCostUsd,
      },
    ]);
    expect(output.note).toBe(`${asOfSentence(AS_OF)}`);
  });

  it("caps the rows but totals every order", async () => {
    const base = await overview();
    const many = Array.from({ length: AI_RULES.maxToolRows + 3 }, (_, i) => ({
      ...base.ordersToPlace[0],
      sku: `SKU-${i}`,
      orderCostUsd: 100,
    }));
    const output = await runTool(
      tool,
      {},
      withOverview({ ...base, ordersToPlace: many }),
    );
    expect(tableByTitle(output, "Orders to place today").rows).toHaveLength(
      AI_RULES.maxToolRows,
    );
    expect(tableByTitle(output, "Totals").rows[0]).toMatchObject({
      orders: many.length,
      total_order_cost_usd: many.length * 100,
    });
    expect(output.note).toContain(
      `Showing the first ${AI_RULES.maxToolRows} of ${many.length} orders.`,
    );
  });

  it("says so when no order is due", async () => {
    const base = await overview();
    const output = await runTool(
      tool,
      {},
      withOverview({ ...base, ordersToPlace: [] }),
    );
    expect(tableByTitle(output, "Orders to place today").rows).toEqual([]);
    expect(output.note).toContain("No routine reorders are due today");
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
