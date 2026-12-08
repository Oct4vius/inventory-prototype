import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Varied bar widths so the placeholder reads like real rows, not a grid. */
const BAR_WIDTHS = ["w-40", "w-24", "w-16", "w-20", "w-12", "w-16"];

/** Suspense fallback with the same frame as DataTable, so nothing jumps when data arrives. */
export function TableSkeleton({ rows = 8, columns = 5 }: { rows?: number; columns?: number }) {
  const columnIndexes = Array.from({ length: columns }, (_, i) => i);

  return (
    <div role="status" className="overflow-hidden rounded-xl border bg-card">
      <span className="sr-only">Loading…</span>
      <div className="flex h-9 items-center gap-6 border-b bg-muted px-3" aria-hidden="true">
        {columnIndexes.map((i) => (
          <Skeleton key={i} className={cn("h-3 bg-foreground/10", i === 0 ? "max-w-24 flex-1" : "ml-auto w-14")} />
        ))}
      </div>
      <div aria-hidden="true">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex h-11 items-center gap-6 border-b px-3 last:border-b-0">
            {columnIndexes.map((i) => (
              <Skeleton
                key={i}
                className={cn("h-3.5", i === 0 ? "max-w-64 flex-1" : ["ml-auto", BAR_WIDTHS[(row + i) % BAR_WIDTHS.length]])}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
