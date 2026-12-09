import { TableSkeleton } from "@/components/table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

/** Same frame as the loaded page (header, 4 cards, recommendation + side column, tables), so nothing jumps. */
export function ProductDetailSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-8">
      <span className="sr-only">Loading product…</span>
      <div className="flex flex-wrap items-end justify-between gap-4" aria-hidden="true">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-72" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Skeleton className="h-7 w-48" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-xl p-3 ring-1 ring-foreground/10">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-3" aria-hidden="true">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <Skeleton className="h-4 w-32" />
          <div className="flex flex-col gap-5 rounded-xl border p-5">
            <Skeleton className="h-6 w-40" />
            <div className="grid grid-cols-2 gap-6 border-y py-4 xl:grid-cols-[1.6fr_1fr_1fr_1fr]">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-5 w-28" />
                </div>
              ))}
            </div>
            {["w-full", "w-11/12", "w-4/5"].map((width) => (
              <Skeleton key={width} className={`h-4 ${width}`} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-8">
          {[3, 4].map((rows) => (
            <div key={rows} className="flex flex-col gap-3">
              <Skeleton className="h-4 w-36" />
              <div className="flex flex-col gap-3 rounded-xl border p-4">
                {Array.from({ length: rows }, (_, i) => (
                  <Skeleton key={i} className="h-4 w-full" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-40" aria-hidden="true" />
        <TableSkeleton rows={2} columns={8} />
      </div>
    </div>
  );
}
