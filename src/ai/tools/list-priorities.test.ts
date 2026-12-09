import { asOfSentence } from "./table";
import { describe, expect, it } from "vitest";
import { AI_RULES } from "@/config/ai";
import type { PriorityItem } from "@/domain/contracts";
import { PRIORITY_RULES } from "@/domain/priority";
import { AS_OF, testCatalogReaders } from "@/services/test-catalog";
import { listPrioritiesTool as tool } from "./list-priorities";
import { NO_DATA_NOTE } from "./table";
import {
  runTool,
  tableByTitle,
  testToolServices,
  withOverview,
} from "./test-services";

const overview = () => testToolServices().priorities.getOverview();

describe("list_priorities", () => {
  it("applies the default limit and no reason", () => {
    expect(tool.input.parse({})).toEqual({ limit: AI_RULES.defaultToolRows });
  });

  it("accepts exactly the registered priority rules as reasons", () => {
    for (const rule of PRIORITY_RULES)
      expect(tool.input.safeParse({ reason: rule.id }).success).toBe(true);
    expect(tool.input.safeParse({ reason: "not-a-rule" }).success).toBe(false);
  });

  it("rejects a limit above the row cap", () => {
    expect(
      tool.input.safeParse({ limit: AI_RULES.maxToolRows + 1 }).success,
    ).toBe(false);
    expect(tool.input.safeParse({ limit: 0 }).success).toBe(false);
  });

  it("returns the home page totals as computed by the service", async () => {
    const expected = await overview();
    const output = await runTool(tool, {});
    expect(tableByTitle(output, "Totals").rows).toEqual([
      {
        as_of: AS_OF,
        revenue_at_risk_usd: expected.totals.revenueAtRiskUsd,
        cash_tied_up_usd: expected.totals.cashTiedUpUsd,
        products_needing_action: expected.items.length,
        product_count: 4,
        late_purchase_orders: expected.totals.latePurchaseOrders,
        avg_days_late: expected.totals.avgDaysLate,
      },
    ]);
    expect(output.note).toContain(`${asOfSentence(AS_OF)}`);
  });

  it("lists the ranked products with their top finding", async () => {
    const expected = await overview();
    const rows = tableByTitle(
      await runTool(tool, {}),
      "Products needing action",
    ).rows;
    expect(rows).toHaveLength(expected.items.length);
    expected.items.forEach((item, index) => {
      expect(rows[index]).toEqual({
        rank: index + 1,
        sku: item.sku,
        name: item.name,
        category: item.category,
        reasons: item.findings.map((f) => f.label).join(", "),
        impact_usd: item.impactUsd,
        impact_label: item.findings[0].impactLabel,
        on_hand: item.onHand,
        days_of_cover: item.daysOfCover,
        summary: item.findings[0].summary,
        order_today: expected.priorityOrders[item.sku] ? "Yes" : "No",
        order_qty: expected.priorityOrders[item.sku]?.orderQty ?? null,
        supplier: expected.priorityOrders[item.sku]?.supplierName ?? null,
        order_cost_usd: expected.priorityOrders[item.sku]?.orderCostUsd ?? null,
        expected_arrival:
          expected.priorityOrders[item.sku]?.expectedArrival ?? null,
      });
    });
    expect(rows.map((r) => r.sku)).toContain("STOCKOUT");
    expect(rows.map((r) => r.sku)).toContain("EXCESS");
  });

  it("keeps only the products flagged for a reason, with their rank in the full list and the full totals", async () => {
    const expected = await overview();
    const output = await runTool(tool, { reason: "excess-stock" });
    const rows = tableByTitle(output, "Products needing action").rows;
    expect(rows.map((r) => r.sku)).toEqual(["EXCESS"]);
    expect(rows[0].rank).toBe(
      expected.items.findIndex((i) => i.sku === "EXCESS") + 1,
    );
    expect(tableByTitle(output, "Totals").rows[0].products_needing_action).toBe(
      expected.items.length,
    );
    expect(output.note).toContain('for "Excess stock"');
  });

  it("returns at most `limit` products", async () => {
    const rows = tableByTitle(
      await runTool(tool, { limit: 1 }),
      "Products needing action",
    ).rows;
    expect(rows).toHaveLength(1);
  });

  it("never returns more rows than the cap", async () => {
    const base = await overview();
    const item: PriorityItem = base.items[0];
    const many = Array.from({ length: AI_RULES.maxToolRows + 10 }, (_, i) => ({
      ...item,
      sku: `SKU-${i}`,
    }));
    const output = await runTool(
      tool,
      { limit: AI_RULES.maxToolRows },
      withOverview({ ...base, items: many }),
    );
    expect(tableByTitle(output, "Products needing action").rows).toHaveLength(
      AI_RULES.maxToolRows,
    );
    expect(output.note).toContain(
      `${many.length} of 4 products need action; showing ${AI_RULES.maxToolRows}.`,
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
