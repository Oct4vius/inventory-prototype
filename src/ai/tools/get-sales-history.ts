import { z } from "zod";
import { AI_RULES } from "@/config/ai";
import type { WeeklySales } from "@/domain/model";
import { skuInput, unknownSkuNote } from "./inputs";
import { asOfSentence, buildTable, joinNote, type Column } from "./table";
import { defineTool } from "./types";

/** Weeks returned when the model does not ask: about half a year. */

const COLUMNS: Column<WeeklySales>[] = [
  {
    key: "week_start",
    label: "Week of (Monday)",
    format: "date",
    value: (w) => w.weekStart,
  },
  {
    key: "retail_units",
    label: "Retail units",
    format: "units",
    value: (w) => w.retailUnits,
  },
  {
    key: "web_units",
    label: "Web units",
    format: "units",
    value: (w) => w.webUnits,
  },
  {
    key: "total_units",
    label: "Total units",
    format: "units",
    value: (w) => w.retailUnits + w.webUnits,
  },
];

export const getSalesHistoryTool = defineTool({
  name: "get_sales_history",
  description:
    "Weekly units sold for one product, by SKU: retail units, web units and total units per week, oldest " +
    "week first. Only full Monday-to-Sunday weeks: the current, unfinished week and a partial first week " +
    "are left out, so a week never looks like a drop because it is incomplete. Use it for sales trends, " +
    "seasonality or channel mix over time. For the forecast, year-over-year change and web share use " +
    "get_product. Units only (no USD). Figures come from the app's sales data.",
  input: z.object({
    sku: skuInput,
    weeks: z
      .number()
      .int()
      .min(1)
      .max(AI_RULES.maxToolRows)
      .default(AI_RULES.defaultSalesWeeks)
      .describe(
        `How many of the most recent full weeks to return, from 1 to ${AI_RULES.maxToolRows}. Default ${AI_RULES.defaultSalesWeeks}.`,
      ),
  }),
  async run({ sku, weeks }, { products }) {
    const detail = await products.getDetail(sku);
    if (detail === null) return { tables: [], note: unknownSkuNote(sku) };

    const recent = detail.weeklySales.slice(-weeks);
    return {
      tables: [
        buildTable(`Weekly sales of ${detail.product.sku}`, COLUMNS, recent),
      ],
      note: joinNote(
        asOfSentence(detail.asOf),
        recent.length === 0
          ? "No full week of sales yet: the product has never sold, or only in the current week."
          : `${recent.length} of ${detail.weeklySales.length} full weeks of history shown.`,
      ),
    };
  },
});
