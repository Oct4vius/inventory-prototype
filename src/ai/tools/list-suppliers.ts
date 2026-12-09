import { z } from "zod";
import { BUSINESS_RULES } from "@/config/business-rules";
import { formatPercent } from "@/lib/format";
import type { SupplierSummary } from "@/services/catalog-service";
import { buildTable, joinNote, rowCapNote, yesNo, type Column } from "./table";
import { defineTool } from "./types";

const { minReceivedPOs, defaultOnTimeRate } = BUSINESS_RULES.supplierHistory;

const COLUMNS: Column<SupplierSummary>[] = [
  { key: "code", label: "Code", format: "text", value: (s) => s.code },
  { key: "name", label: "Supplier", format: "text", value: (s) => s.name },
  { key: "country", label: "Country", format: "text", value: (s) => s.country },
  {
    key: "payment_terms_days",
    label: "Payment terms",
    format: "days",
    value: (s) => s.paymentTermsDays,
  },
  {
    key: "on_time_rate",
    label: "On-time rate",
    format: "percent",
    value: (s) => s.onTimeRate,
  },
  {
    key: "avg_days_late",
    label: "Average days late",
    format: "days",
    value: (s) => s.avgDaysLate,
  },
  {
    key: "received_pos",
    label: "Received POs",
    format: "units",
    value: (s) => s.receivedPOs,
  },
  {
    key: "open_pos",
    label: "Open POs",
    format: "units",
    value: (s) => s.openPOs,
  },
  {
    key: "open_late_pos",
    label: "Open POs past due",
    format: "units",
    value: (s) => s.openLatePOs,
  },
  {
    key: "uses_default_reliability",
    label: "Too little history",
    format: "text",
    value: (s) => yesNo(s.usesDefaultReliability),
  },
  {
    key: "product_count",
    label: "Products supplied",
    format: "units",
    value: (s) => s.productCount,
  },
];

const RELIABILITY_NOTE =
  `On-time rate and average days late come from received purchase orders. With fewer than ${minReceivedPOs} ` +
  `received POs the history is too short, so the app assumes ${formatPercent(defaultOnTimeRate)} on time ` +
  "and no delay (Too little history = Yes).";

export const listSuppliersTool = defineTool({
  name: "list_suppliers",
  description:
    "Every supplier with its delivery record: on-time rate (share of received POs on or before the expected " +
    "date), average days late, received and open purchase orders, open POs past their expected date, " +
    "payment terms (days), country and how many products it can supply. Says when a supplier has too " +
    "little history and the app assumes a default reliability. Use it for 'which supplier is least " +
    "reliable' or 'who has late orders'. To compare suppliers for one product (unit cost, lead time, " +
    "total expected cost) use get_product. All figures are computed by the app.",
  input: z.object({}),
  async run(_input, { catalog }) {
    const suppliers = await catalog.listSuppliers();
    return {
      tables: [buildTable("Suppliers", COLUMNS, suppliers)],
      note: joinNote(
        suppliers.length === 0
          ? "There are no suppliers on file."
          : RELIABILITY_NOTE,
        rowCapNote(suppliers.length, "suppliers"),
      ),
    };
  },
});
