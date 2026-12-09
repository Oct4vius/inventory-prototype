import { z } from "zod";
import type { PriorityItem } from "@/domain/contracts";
import { PRIORITY_RULES } from "@/domain/priority";
import { filterByReason } from "@/domain/priority/filter";
import type {
  OrderToPlace,
  PriorityOverview,
} from "@/services/priority-service";
import { limitInput } from "./inputs";
import {
  NO_DATA_NOTE,
  asOfSentence,
  buildTable,
  joinNote,
  type Column,
  yesNo,
} from "./table";
import { defineTool } from "./types";

// The reasons come from the rule registry: a new priority rule is a new valid value, with no edit here.
const REASON_IDS = PRIORITY_RULES.map((rule) => rule.id) as [
  string,
  ...string[],
];
const REASON_LIST = PRIORITY_RULES.map(
  (rule) => `"${rule.id}" (${rule.label})`,
).join(", ");

type Ranked = { rank: number; item: PriorityItem; order: OrderToPlace | null };

const TOTAL_COLUMNS: Column<{ overview: PriorityOverview; asOf: string }>[] = [
  { key: "as_of", label: "As of", format: "date", value: ({ asOf }) => asOf },
  {
    key: "revenue_at_risk_usd",
    label: "Revenue at risk",
    format: "usd",
    value: ({ overview }) => overview.totals.revenueAtRiskUsd,
  },
  {
    key: "cash_tied_up_usd",
    label: "Cash tied up",
    format: "usd",
    value: ({ overview }) => overview.totals.cashTiedUpUsd,
  },
  {
    key: "products_needing_action",
    label: "Products needing action",
    format: "units",
    value: ({ overview }) => overview.items.length,
  },
  {
    key: "product_count",
    label: "Products in catalog",
    format: "units",
    value: ({ overview }) => overview.productCount,
  },
  {
    key: "late_purchase_orders",
    label: "Late purchase orders",
    format: "units",
    value: ({ overview }) => overview.totals.latePurchaseOrders,
  },
  {
    key: "avg_days_late",
    label: "Average days late",
    format: "days",
    value: ({ overview }) => overview.totals.avgDaysLate,
  },
];

// The impact, its label and the summary describe the top finding: the one the product is ranked by.
const ITEM_COLUMNS: Column<Ranked>[] = [
  { key: "rank", label: "Rank", format: "units", value: ({ rank }) => rank },
  { key: "sku", label: "SKU", format: "text", value: ({ item }) => item.sku },
  {
    key: "name",
    label: "Product",
    format: "text",
    value: ({ item }) => item.name,
  },
  {
    key: "category",
    label: "Category",
    format: "text",
    value: ({ item }) => item.category,
  },
  {
    key: "reasons",
    label: "Reasons",
    format: "text",
    value: ({ item }) => item.findings.map((f) => f.label).join(", "),
  },
  {
    key: "impact_usd",
    label: "Impact",
    format: "usd",
    value: ({ item }) => item.impactUsd,
  },
  {
    key: "impact_label",
    label: "Impact is",
    format: "text",
    value: ({ item }) => item.findings[0]?.impactLabel ?? null,
  },
  {
    key: "on_hand",
    label: "On hand",
    format: "units",
    value: ({ item }) => item.onHand,
  },
  {
    key: "days_of_cover",
    label: "Days of cover",
    format: "cover",
    value: ({ item }) => item.daysOfCover,
  },
  {
    key: "summary",
    label: "Why",
    format: "text",
    value: ({ item }) => item.findings[0]?.summary ?? null,
  },
  // The order to place today (the product page's recommendation); empty when none is needed.
  {
    key: "order_today",
    label: "Order today",
    format: "text",
    value: ({ order }) => yesNo(order !== null),
  },
  {
    key: "order_qty",
    label: "Order qty",
    format: "units",
    value: ({ order }) => order?.orderQty ?? null,
  },
  {
    key: "supplier",
    label: "Supplier",
    format: "text",
    value: ({ order }) => order?.supplierName ?? null,
  },
  {
    key: "order_cost_usd",
    label: "Order cost",
    format: "usd",
    value: ({ order }) => order?.orderCostUsd ?? null,
  },
  {
    key: "expected_arrival",
    label: "Expected arrival",
    format: "date",
    value: ({ order }) => order?.expectedArrival ?? null,
  },
];

export const listPrioritiesTool = defineTool({
  name: "list_priorities",
  description:
    "The priority list from the home page: products that need action today, ranked by money impact " +
    "(highest first), each with its reasons and a plain-language summary written by the app. Also returns " +
    "the totals: revenue at risk (USD of sales lost before new stock arrives), cash tied up in excess stock " +
    "(USD at standard cost), how many products need action, and late purchase orders with their average " +
    "days late. A product's impact is the largest of its findings, not their sum. Use it for questions like " +
    "'what needs attention today', 'what will stock out', 'where is cash tied up' or 'which orders are late'; " +
    "pass a reason to narrow the list. Each row also has the order to place today, if any: quantity, " +
    "recommended supplier, cost (USD) and expected arrival. For 'what should I order today' use this tool " +
    "and list_orders_to_place (routine reorders that are not a money risk); no get_product call is needed. " +
    "For one product's trade-offs (why this supplier, the alternatives) use get_product. " +
    "Units: impact in USD, on hand in units, days of cover in days (null = no demand). All figures are " +
    "computed by the app.",
  input: z.object({
    reason: z
      .enum(REASON_IDS)
      .optional()
      .describe(
        `Only products flagged for this reason: ${REASON_LIST}. Omit for every reason.`,
      ),
    limit: limitInput("products"),
  }),
  async run({ reason, limit }, { priorities }) {
    const overview = await priorities.getOverview();
    if (overview.asOf === null) return { tables: [], note: NO_DATA_NOTE };

    // The rank is the position in the full ranking, so it matches the home page even when filtered.
    const rankBySku = new Map(
      overview.items.map((item, index) => [item.sku, index + 1]),
    );
    const matching = filterByReason(overview.items, reason ?? null);
    const shown: Ranked[] = matching
      .slice(0, limit)
      .map((item) => ({
        item,
        rank: rankBySku.get(item.sku) ?? 0,
        order: overview.priorityOrders[item.sku] ?? null,
      }));
    const reasonLabel = PRIORITY_RULES.find(
      (rule) => rule.id === reason,
    )?.label;

    return {
      tables: [
        buildTable("Totals", TOTAL_COLUMNS, [
          { overview, asOf: overview.asOf },
        ]),
        buildTable("Products needing action", ITEM_COLUMNS, shown),
      ],
      note: joinNote(
        asOfSentence(overview.asOf),
        `${matching.length} of ${overview.productCount} products need action` +
          `${reasonLabel ? ` for "${reasonLabel}"` : ""}; showing ${shown.length}.`,
        reasonLabel &&
          "The totals are for the whole list, not only this reason; each total is already for its own reason " +
            "(cash tied up = excess stock only, revenue at risk = stock-out risk only).",
        "Rank is the position in the full ranking by money impact.",
      ),
    };
  },
});
