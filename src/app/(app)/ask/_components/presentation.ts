import type { Cell, ColumnFormat, DataTable } from "@/ai/contracts";
import { EMPTY_CELL, formatDecimal, formatUnits } from "@/lib/format";

/**
 * Display helpers for the "Data behind this answer" section. Pure: no business math,
 * only turning tool names, parameters and columns into something an ops lead can read.
 */

/** "list_priorities" -> ["list", "priorities"]; "maxDays" -> ["max", "days"]. */
function words(identifier: string): string[] {
  return identifier
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

/** Tool name as a short sentence: "list_priorities" -> "List priorities". */
export function toolLabel(name: string): string {
  const text = words(name).join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Parameter name in plain words: "supplier_code" -> "supplier code". */
export function paramLabel(key: string): string {
  return words(key).join(" ");
}

/** A parameter value as text. Numbers go through the shared formatter; lists are comma-separated. */
export function paramValue(value: unknown): string {
  if (value === null || value === undefined) return EMPTY_CELL;
  if (typeof value === "number") return formatDecimal(value);
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(paramValue).join(", ");
  return JSON.stringify(value);
}

export type ParamChip = { key: string; label: string; value: string };

/** The parameters a tool ran with, as label/value chips, in the order the tool received them. */
export function paramChips(input: Record<string, unknown>): ParamChip[] {
  return Object.entries(input).map(([key, value]) => ({ key, label: paramLabel(key), value: paramValue(value) }));
}

/** Numbers and dates line up on the right, like every other table in the app. */
export const COLUMN_ALIGN: Record<ColumnFormat, "left" | "right"> = {
  text: "left",
  usd: "right",
  units: "right",
  cover: "right",
  days: "right",
  date: "right",
  percent: "right",
  decimal: "right",
};

type Row = DataTable["rows"][number];

/** A row that names a product links to its page (reorder recommendation and history). */
export function productHrefFor(row: Row): string | undefined {
  const sku: Cell | undefined = row.sku;
  return typeof sku === "string" && sku.length > 0 ? `/products/${encodeURIComponent(sku)}` : undefined;
}

/** "3 rows" / "1 row", for the collapsed summary of a table. */
export function rowCountLabel(count: number): string {
  return `${formatUnits(count)} ${count === 1 ? "row" : "rows"}`;
}
