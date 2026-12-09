import type { DataTable as ToolTable } from "@/ai/contracts";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { formatCell } from "@/lib/format";
import { COLUMN_ALIGN, productHrefFor } from "./presentation";

type Row = { index: number; values: ToolTable["rows"][number]; href: string | undefined };

/**
 * One table a tool returned, drawn with the app's shared DataTable. Raw values are formatted
 * per column by formatCell; nothing is computed here. Rows that name a product link to its page.
 */
export function ResultTable({ table }: { table: ToolTable }) {
  const columns: DataTableColumn<Row>[] = table.columns.map((column) => ({
    key: column.key,
    header: column.label,
    align: COLUMN_ALIGN[column.format],
    render: (row) => formatCell(row.values[column.key] ?? null, column.format),
  }));
  const rows: Row[] = table.rows.map((values, index) => ({ index, values, href: productHrefFor(values) }));
  const linkable = rows.length > 0 && rows.every((row) => row.href !== undefined);

  return (
    <DataTable
      caption={table.title}
      columns={columns}
      rows={rows}
      // Tool rows have no id; their order is fixed, so the position is a stable key.
      getRowKey={(row) => String(row.index)}
      getRowHref={linkable ? (row) => row.href ?? "" : undefined}
      // Shorter than a page table: several of these can sit in one answer.
      className="max-h-[26rem]"
      empty={
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          The tool ran and found no rows.
        </p>
      }
    />
  );
}
