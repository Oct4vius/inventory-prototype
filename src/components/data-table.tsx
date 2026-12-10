import Link from "next/link";
import type { ReactNode } from "react";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type DataTableColumn<Row> = {
  key: string;
  header: string;
  /** "right" for numbers, so digits line up. */
  align?: "left" | "right";
  /** On a phone, where each row is a card: take the card's full width (long text, chips). */
  fullWidth?: boolean;
  render: (row: Row) => ReactNode;
};

type DataTableProps<Row> = {
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowKey: (row: Row) => string;
  /** Makes the whole row a link (through the first cell, so it works by keyboard). */
  getRowHref?: (row: Row) => string;
  /** Describes the table for screen readers. */
  caption: string;
  /** Shown instead of the table when there are no rows. */
  empty?: ReactNode;
  /** Classes for the scroll area, e.g. a different max height. */
  className?: string;
};

const alignClass = { left: "text-left", right: "text-right" } as const;

/** Makes the first cell a link whose ::after covers the whole row or card (works by keyboard). */
function StretchedLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
    >
      {children}
    </Link>
  );
}

/**
 * Generic, typed table. A server component: column render functions run on the
 * server and never cross into the browser.
 * The table owns its scroll area, so the header stays visible (sticky) and wide
 * tables scroll sideways in any container, including narrow panels.
 * On a phone the same columns render as a list of cards instead: the first column is the card's
 * title, the others are label/value pairs, so no figure hides off-screen behind a sideways scroll.
 */
export function DataTable<Row>({
  columns,
  rows,
  getRowKey,
  getRowHref,
  caption,
  empty,
  className,
}: DataTableProps<Row>) {
  if (rows.length === 0 && empty) return empty;

  const [titleColumn, ...detailColumns] = columns;

  return (
    <>
      <ul aria-label={caption} className="flex flex-col gap-2 sm:hidden">
        {rows.map((row) => {
          const href = getRowHref?.(row);
          const title = titleColumn.render(row);
          return (
            <li key={getRowKey(row)} className="relative rounded-xl border bg-card p-3 text-sm tabular-nums">
              {href ? <StretchedLink href={href}>{title}</StretchedLink> : title}
              {detailColumns.length > 0 && (
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-3">
                  {detailColumns.map((column) => (
                    <div key={column.key} className={cn("flex min-w-0 flex-col gap-0.5", column.fullWidth && "col-span-2")}>
                      <dt className="text-xs text-muted-foreground">{column.header}</dt>
                      <dd className="min-w-0">{column.render(row)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          );
        })}
      </ul>

      <div
        className={cn(
          "hidden max-h-[calc(100dvh-var(--app-header-height)-3rem)] overflow-auto rounded-xl border bg-card sm:block",
          className,
        )}
      >
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <TableHeader className="sticky top-0 z-10 bg-muted [&_tr]:border-b-0">
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => (
              <TableHead
                key={column.key}
                scope="col"
                // Inset shadow instead of a border: borders vanish on sticky cells.
                className={cn(
                  "h-9 px-3 text-xs font-medium text-muted-foreground shadow-[inset_0_-1px_0_var(--border)]",
                  alignClass[column.align ?? "left"],
                )}
              >
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const href = getRowHref?.(row);
            return (
              <TableRow key={getRowKey(row)} className={cn(href && "relative cursor-pointer")}>
                {columns.map((column, index) => {
                  const content = column.render(row);
                  return (
                    <TableCell key={column.key} className={cn("px-3 py-2.5", alignClass[column.align ?? "left"])}>
                      {href && index === 0 ? (
                        // Anything clickable inside another cell needs `relative z-10` to sit above the link.
                        <StretchedLink href={href}>{content}</StretchedLink>
                      ) : (
                        content
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </table>
      </div>
    </>
  );
}
