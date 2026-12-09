import { formatDate } from "@/lib/format";
import { AI_RULES } from "@/config/ai";
import type { IsoDate } from "@/domain/model";
import type { Cell, ColumnFormat, DataTable } from "../contracts";

/**
 * Builders shared by every tool (DRY): one column spec yields both the column header and each
 * row's value, so every row has every column key by construction.
 */

/** One column: its key (snake_case), header, UI format and how to read the raw value from an item. */
export type Column<Item> = {
  key: string;
  label: string;
  format: ColumnFormat;
  value: (item: Item) => Cell;
};

/** A table of raw values, capped at AI_RULES.maxToolRows rows so a broad question cannot flood the context. */
export function buildTable<Item>(
  title: string,
  columns: readonly Column<Item>[],
  items: readonly Item[],
): DataTable {
  return {
    title,
    columns: columns.map(({ key, label, format }) => ({ key, label, format })),
    rows: items
      .slice(0, AI_RULES.maxToolRows)
      .map((item) =>
        Object.fromEntries(
          columns.map((column) => [column.key, column.value(item)]),
        ),
      ),
  };
}

/** "Showing the first 50 of 63 orders." when a list is longer than the row cap; null otherwise. */
export function rowCapNote(total: number, noun: string): string | null {
  return total > AI_RULES.maxToolRows
    ? `Showing the first ${AI_RULES.maxToolRows} of ${total} ${noun}.`
    : null;
}

/** Joins the note's sentences, skipping empty ones; undefined when there is nothing to say. */
export function joinNote(
  ...sentences: (string | null | undefined | false)[]
): string | undefined {
  const text = sentences.filter(Boolean).join(" ");
  return text === "" ? undefined : text;
}

export function asOfSentence(asOf: IsoDate): string {
  return `Data as of ${formatDate(asOf, { withYear: true })}.`;
}

export const NO_DATA_NOTE =
  "There is no inventory data yet, so there is nothing to report.";

/** Booleans as a text cell the model and the UI read the same way. */
export function yesNo(value: boolean): "Yes" | "No" {
  return value ? "Yes" : "No";
}
