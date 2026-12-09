import { z } from "zod";
import type { OrderToPlace } from "@/services/priority-service";
import {
  NO_DATA_NOTE,
  asOfSentence,
  buildTable,
  joinNote,
  rowCapNote,
  type Column,
} from "./table";
import { defineTool } from "./types";

const COLUMNS: Column<OrderToPlace>[] = [
  { key: "sku", label: "SKU", format: "text", value: (o) => o.sku },
  { key: "name", label: "Product", format: "text", value: (o) => o.name },
  {
    key: "category",
    label: "Category",
    format: "text",
    value: (o) => o.category,
  },
  {
    key: "days_of_cover",
    label: "Days of cover",
    format: "cover",
    value: (o) => o.daysOfCover,
  },
  {
    key: "order_qty",
    label: "Order qty",
    format: "units",
    value: (o) => o.orderQty,
  },
  {
    key: "supplier",
    label: "Supplier",
    format: "text",
    value: (o) => o.supplierName,
  },
  {
    key: "supplier_code",
    label: "Supplier code",
    format: "text",
    value: (o) => o.supplierCode,
  },
  {
    key: "order_cost_usd",
    label: "Order cost",
    format: "usd",
    value: (o) => o.orderCostUsd,
  },
  {
    key: "expected_arrival",
    label: "Expected arrival",
    format: "date",
    value: (o) => o.expectedArrival,
  },
];

const TOTAL_COLUMNS: Column<{
  asOf: string;
  orders: number;
  totalCostUsd: number;
}>[] = [
  { key: "as_of", label: "As of", format: "date", value: (t) => t.asOf },
  {
    key: "orders",
    label: "Orders to place",
    format: "units",
    value: (t) => t.orders,
  },
  {
    key: "total_order_cost_usd",
    label: "Total order cost",
    format: "usd",
    value: (t) => t.totalCostUsd,
  },
];

export const listOrdersToPlaceTool = defineTool({
  name: "list_orders_to_place",
  description:
    "Reorders due today on products that are NOT on the priority list: stock is at or below the reorder " +
    "point, but an order placed today still arrives before it runs out, so there is no money at risk yet. " +
    "Each row has the recommended order quantity (units), the recommended supplier, the order cost (USD) " +
    "and the expected arrival date; least days of cover first. A totals table gives the number of orders " +
    "and their total cost (USD). Use it for 'what should I order today' " +
    "together with list_priorities (products at risk of a stock-out are there, not here). For the " +
    "trade-offs behind one product's order use get_product. All figures are computed by the app.",
  input: z.object({}),
  async run(_input, { priorities }) {
    const overview = await priorities.getOverview();
    if (overview.asOf === null) return { tables: [], note: NO_DATA_NOTE };

    const orders = overview.ordersToPlace;
    const totals = {
      asOf: overview.asOf,
      orders: orders.length,
      // Over every order, including any beyond the row cap.
      totalCostUsd: orders.reduce((sum, o) => sum + o.orderCostUsd, 0),
    };
    return {
      tables: [
        buildTable("Totals", TOTAL_COLUMNS, [totals]),
        buildTable("Orders to place today", COLUMNS, orders),
      ],
      note: joinNote(
        asOfSentence(overview.asOf),
        orders.length === 0 &&
          "No routine reorders are due today outside the priority list.",
        rowCapNote(orders.length, "orders"),
      ),
    };
  },
});
