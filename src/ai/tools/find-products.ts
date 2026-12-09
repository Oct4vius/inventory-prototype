import { z } from "zod";
import { BUSINESS_RULES } from "@/config/business-rules";
import type { AbcClass } from "@/domain/abc";
import { formatPercent } from "@/lib/format";
import type {
  ProductSortKey,
  ProductSummary,
} from "@/services/catalog-service";
import { limitInput } from "./inputs";
import {
  NO_DATA_NOTE,
  asOfSentence,
  buildTable,
  joinNote,
  yesNo,
  type Column,
} from "./table";
import { defineTool } from "./types";

// Records keyed by the service's types: the compiler rejects a missing or unknown value.
const SORT_ORDERS: Record<ProductSortKey, string> = {
  revenue: "revenue of the last 365 days, highest first",
  daysOfCover: "days of cover, lowest first (products with no demand last)",
  onHand: "units on hand, highest first",
};

const { aCumulativeShare, bCumulativeShare } = BUSINESS_RULES.abc;
const ABC_CLASSES: Record<AbcClass, string> = {
  A: `the products making up the first ${formatPercent(aCumulativeShare)} of revenue`,
  B: `the next products, up to ${formatPercent(bCumulativeShare)} of revenue`,
  C: "the rest",
};

const describeKeys = (values: Record<string, string>) =>
  Object.entries(values)
    .map(([key, text]) => `"${key}" = ${text}`)
    .join("; ");

const COLUMNS: Column<ProductSummary>[] = [
  { key: "sku", label: "SKU", format: "text", value: (p) => p.sku },
  { key: "name", label: "Product", format: "text", value: (p) => p.name },
  {
    key: "category",
    label: "Category",
    format: "text",
    value: (p) => p.category,
  },
  {
    key: "abc_class",
    label: "ABC class",
    format: "text",
    value: (p) => p.abcClass,
  },
  { key: "on_hand", label: "On hand", format: "units", value: (p) => p.onHand },
  {
    key: "days_of_cover",
    label: "Days of cover",
    format: "cover",
    value: (p) => p.daysOfCover,
  },
  {
    key: "forecast_units_per_day",
    label: "Forecast units/day",
    format: "decimal",
    value: (p) => p.dailyUnits,
  },
  {
    key: "units_last_365d",
    label: "Units sold (365 days)",
    format: "units",
    value: (p) => p.units365d,
  },
  {
    key: "revenue_last_365d_usd",
    label: "Revenue (365 days)",
    format: "usd",
    value: (p) => p.revenue365dUsd,
  },
  {
    key: "needs_reorder",
    label: "Needs reorder",
    format: "text",
    value: (p) => yesNo(p.needsReorder),
  },
];

export const findProductsTool = defineTool({
  name: "find_products",
  description:
    "Search and rank the whole catalog. Filter by text in the SKU or name, by category and by ABC class, " +
    "then sort by revenue, days of cover or units on hand. Each row has the category, ABC class, units on " +
    "hand, days of cover (null = no demand), forecast units per day, units sold and revenue (USD, list price) " +
    "over the last 365 days, and whether it needs a reorder now (same rule as the product page). Use it to " +
    "find a product's SKU from its name, for 'top sellers', 'lowest cover in a category' or 'all class A " +
    "products'. For products that need action today use list_priorities; for one product's details use " +
    "get_product. All figures are computed by the app.",
  input: z.object({
    query: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe(
        "Text to find in the SKU or product name, case-insensitive, e.g. 'lamp'. Omit for every product.",
      ),
    category: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe(
        "Exact category name, case-insensitive. Omit for every category.",
      ),
    abcClass: z
      .enum(Object.keys(ABC_CLASSES) as [AbcClass, ...AbcClass[]])
      .optional()
      .describe(
        `ABC class by revenue: ${describeKeys(ABC_CLASSES)}. Omit for every class.`,
      ),
    sortBy: z
      .enum(Object.keys(SORT_ORDERS) as [ProductSortKey, ...ProductSortKey[]])
      .default("revenue")
      .describe(`Sort order: ${describeKeys(SORT_ORDERS)}. Default "revenue".`),
    limit: limitInput("products"),
  }),
  async run(filter, { catalog }) {
    const list = await catalog.listProducts(filter);
    if (list === null) return { tables: [], note: NO_DATA_NOTE };

    let noMatch: string | null = null;
    if (list.matched === 0) {
      const categories = await catalog.listCategories();
      noMatch = `No product matches these filters. The categories are: ${categories.join(", ")}.`;
    }
    return {
      tables: [buildTable("Products", COLUMNS, list.products)],
      note: joinNote(
        asOfSentence(list.asOf),
        noMatch ??
          `Matched ${list.matched} products; showing ${list.products.length}, sorted by ${SORT_ORDERS[filter.sortBy]}.`,
      ),
    };
  },
});
