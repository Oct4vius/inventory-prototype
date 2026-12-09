import { z } from "zod";
import type {
  PriorityFinding,
  SupplierOptionEvaluation,
} from "@/domain/contracts";
import type { ArrivalSource } from "@/domain/stockout";
import type { ProductDetail, ProductOpenPO } from "@/services/product-service";
import { skuInput, unknownSkuNote } from "./inputs";
import {
  asOfSentence,
  buildTable,
  joinNote,
  yesNo,
  type Column,
} from "./table";
import { defineTool } from "./types";

/** Supplier display name, falling back to the code (as the product page does). */
function supplierLabel(detail: ProductDetail, code: string): string {
  return detail.supplierNames[code] ?? code;
}

function arrivalSourceText(
  detail: ProductDetail,
  source: ArrivalSource | null,
): string | null {
  if (source === null) return null;
  const supplier = supplierLabel(detail, source.supplierCode);
  return source.kind === "po"
    ? `Open PO ${source.poNumber} from ${supplier}`
    : `An order placed today with ${supplier}`;
}

const PRODUCT_COLUMNS: Column<ProductDetail>[] = [
  { key: "sku", label: "SKU", format: "text", value: (d) => d.product.sku },
  {
    key: "name",
    label: "Product",
    format: "text",
    value: (d) => d.product.name,
  },
  {
    key: "category",
    label: "Category",
    format: "text",
    value: (d) => d.product.category,
  },
  {
    key: "abc_class",
    label: "ABC class",
    format: "text",
    value: (d) => d.abcClass,
  },
  {
    key: "unit_price_usd",
    label: "Unit price",
    format: "usd",
    value: (d) => d.product.unitPrice,
  },
  {
    key: "standard_cost_usd",
    label: "Standard cost",
    format: "usd",
    value: (d) => d.product.unitCost,
  },
  { key: "on_hand", label: "On hand", format: "units", value: (d) => d.onHand },
  {
    key: "days_of_cover",
    label: "Days of cover",
    format: "cover",
    value: (d) => d.daysOfCover,
  },
  {
    key: "forecast_units_per_day",
    label: "Forecast units/day",
    format: "decimal",
    value: (d) => d.demand.dailyUnits,
  },
  {
    key: "yoy_change",
    label: "Year-over-year change",
    format: "percent",
    value: (d) => d.trendChange,
  },
  {
    key: "web_share",
    label: "Web share",
    format: "percent",
    value: (d) => d.webShare,
  },
  {
    key: "units_last_365d",
    label: "Units sold (365 days)",
    format: "units",
    value: (d) => d.demandStats?.units365d ?? 0,
  },
  {
    key: "new_product",
    label: "New product",
    format: "text",
    value: (d) => yesNo(d.demand.isNewProduct),
  },
  { key: "as_of", label: "As of", format: "date", value: (d) => d.asOf },
];

const RECOMMENDATION_COLUMNS: Column<ProductDetail>[] = [
  {
    key: "needs_reorder",
    label: "Needs reorder",
    format: "text",
    value: (d) => yesNo(d.recommendation.needsReorder),
  },
  {
    key: "supplier",
    label: "Recommended supplier",
    format: "text",
    value: (d) =>
      d.recommendation.chosen
        ? supplierLabel(d, d.recommendation.chosen.supplierCode)
        : null,
  },
  {
    key: "supplier_code",
    label: "Supplier code",
    format: "text",
    value: (d) => d.recommendation.chosen?.supplierCode ?? null,
  },
  {
    key: "order_qty",
    label: "Order qty",
    format: "units",
    value: (d) => d.recommendation.chosen?.orderQty ?? null,
  },
  {
    key: "order_cost_usd",
    label: "Order cost",
    format: "usd",
    value: (d) => d.recommendation.chosen?.orderCostUsd ?? null,
  },
  {
    key: "expected_arrival",
    label: "Expected arrival",
    format: "date",
    value: (d) => d.recommendation.chosen?.expectedArrival ?? null,
  },
  {
    key: "safety_stock",
    label: "Safety stock",
    format: "units",
    value: (d) => d.recommendation.safetyStock,
  },
  {
    key: "reorder_point",
    label: "Reorder point",
    format: "units",
    value: (d) => d.recommendation.reorderPoint,
  },
  {
    key: "on_order",
    label: "On order",
    format: "units",
    value: (d) => d.recommendation.onOrder,
  },
];

const REASONING_COLUMNS: Column<string>[] = [
  {
    key: "explanation",
    label: "Explanation",
    format: "text",
    value: (sentence) => sentence,
  },
];

/**
 * One column per supplier cost factor, read from the data by factorKey (as the product page does):
 * a new factor in the registry shows up here with no edit.
 */
function supplierOptionColumns(
  detail: ProductDetail,
): Column<SupplierOptionEvaluation>[] {
  const { recommendation } = detail;
  const costColumns: Column<SupplierOptionEvaluation>[] = (
    recommendation.options[0]?.costs ?? []
  ).map((line) => ({
    key: `cost_${line.factorKey.replaceAll("-", "_")}_usd`,
    label: line.label,
    format: "usd",
    value: (option) =>
      option.costs.find((c) => c.factorKey === line.factorKey)?.usd ?? 0,
  }));
  return [
    {
      key: "supplier",
      label: "Supplier",
      format: "text",
      value: (o) => supplierLabel(detail, o.supplierCode),
    },
    {
      key: "supplier_code",
      label: "Supplier code",
      format: "text",
      value: (o) => o.supplierCode,
    },
    {
      key: "unit_cost_usd",
      label: "Unit cost",
      format: "usd",
      value: (o) => o.unitCost,
    },
    {
      key: "moq",
      label: "Minimum order",
      format: "units",
      value: (o) => o.moq,
    },
    {
      key: "order_qty",
      label: "Order qty",
      format: "units",
      value: (o) => o.orderQty,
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
    {
      key: "on_time_rate",
      label: "On-time rate",
      format: "percent",
      value: (o) => o.reliability.onTimeRate,
    },
    {
      key: "avg_days_late",
      label: "Average days late",
      format: "days",
      value: (o) => o.reliability.avgDaysLate,
    },
    // Cost lines price every option on the same quantity, so they compare like for like.
    {
      key: "comparison_qty",
      label: "Costs compared on qty",
      format: "units",
      value: (o) => o.comparisonQty,
    },
    ...costColumns,
    {
      key: "total_expected_cost_usd",
      label: "Total expected cost",
      format: "usd",
      value: (o) => o.totalCostUsd,
    },
    {
      key: "recommended",
      label: "Recommended",
      format: "text",
      value: (o) =>
        yesNo(o.supplierCode === recommendation.chosen?.supplierCode),
    },
  ];
}

const FINDING_COLUMNS: Column<PriorityFinding>[] = [
  { key: "reason", label: "Reason", format: "text", value: (f) => f.label },
  { key: "severity", label: "Severity", format: "text", value: (f) => f.tone },
  {
    key: "impact_usd",
    label: "Impact",
    format: "usd",
    value: (f) => f.impactUsd,
  },
  {
    key: "impact_label",
    label: "Impact is",
    format: "text",
    value: (f) => f.impactLabel,
  },
  { key: "summary", label: "Why", format: "text", value: (f) => f.summary },
];

function projectionColumns(
  detail: ProductDetail,
): Column<ProductDetail["projection"]>[] {
  return [
    {
      key: "stockout_date",
      label: "Runs out on",
      format: "date",
      value: (p) => p.stockoutDate,
    },
    {
      key: "next_arrival_date",
      label: "Next stock arrives",
      format: "date",
      value: (p) => p.nextArrivalDate,
    },
    {
      key: "next_arrival_source",
      label: "From",
      format: "text",
      value: (p) => arrivalSourceText(detail, p.arrivalSource),
    },
    {
      key: "gap_days",
      label: "Days without stock",
      format: "days",
      value: (p) => p.gapDays,
    },
    {
      key: "units_short",
      label: "Units short",
      format: "units",
      value: (p) => p.unitsShort,
    },
    {
      key: "revenue_at_risk_usd",
      label: "Revenue at risk",
      format: "usd",
      value: (p) => p.revenueAtRiskUsd,
    },
  ];
}

const OPEN_PO_COLUMNS: Column<ProductOpenPO>[] = [
  { key: "po_number", label: "PO", format: "text", value: (po) => po.poNumber },
  {
    key: "supplier",
    label: "Supplier",
    format: "text",
    value: (po) => po.supplierName,
  },
  { key: "qty", label: "Qty", format: "units", value: (po) => po.qty },
  {
    key: "unit_cost_usd",
    label: "Unit cost",
    format: "usd",
    value: (po) => po.unitCost,
  },
  {
    key: "ordered_at",
    label: "Ordered",
    format: "date",
    value: (po) => po.orderedAt,
  },
  {
    key: "expected_at",
    label: "Expected",
    format: "date",
    value: (po) => po.expectedAt,
  },
  {
    key: "estimated_arrival",
    label: "Estimated arrival",
    format: "date",
    value: (po) => po.estimatedArrival,
  },
  {
    key: "days_late",
    label: "Days late",
    format: "days",
    value: (po) => po.daysLate,
  },
];

export const getProductTool = defineTool({
  name: "get_product",
  description:
    "Everything the app knows about one product, by SKU: price and standard cost (USD), stock on hand " +
    "(units), days of cover, the demand forecast (units/day), year-over-year change, web share, ABC class; " +
    "the reorder recommendation (whether to reorder now, quantity, supplier, cost, expected arrival, safety " +
    "stock, reorder point) with the app's own explanation of the choice and its trade-offs; every supplier " +
    "option with its cost lines in USD; the risk findings; the stock-out projection; and open purchase " +
    "orders. Use it for 'how much should I order of X', 'why is X flagged', 'when does X run out' or to " +
    "compare suppliers for one product. Use find_products first if you only know a name; use " +
    "get_sales_history for weekly sales. All figures are computed by the app; quote the explanation rather " +
    "than recomputing it.",
  input: z.object({ sku: skuInput }),
  async run({ sku }, { products }) {
    const detail = await products.getDetail(sku);
    if (detail === null) return { tables: [], note: unknownSkuNote(sku) };

    const { recommendation, findings, openPOs } = detail;
    const tables = [
      buildTable("Product", PRODUCT_COLUMNS, [detail]),
      buildTable("Reorder recommendation", RECOMMENDATION_COLUMNS, [detail]),
      buildTable(
        "Why (domain explanation)",
        REASONING_COLUMNS,
        recommendation.reasoning,
      ),
    ];
    if (recommendation.options.length > 0) {
      tables.push(
        buildTable(
          "Supplier options",
          supplierOptionColumns(detail),
          recommendation.options,
        ),
      );
    }
    if (findings.length > 0)
      tables.push(buildTable("Risk findings", FINDING_COLUMNS, findings));
    tables.push(
      buildTable("Stock-out projection", projectionColumns(detail), [
        detail.projection,
      ]),
    );
    if (openPOs.length > 0)
      tables.push(buildTable("Open purchase orders", OPEN_PO_COLUMNS, openPOs));

    return {
      tables,
      note: joinNote(
        asOfSentence(detail.asOf),
        findings.length === 0 &&
          "No risk findings: this product is not on the priority list.",
        openPOs.length === 0 && "No open purchase orders.",
        detail.demand.isNewProduct &&
          "New product: the forecast has little history behind it.",
      ),
    };
  },
});
