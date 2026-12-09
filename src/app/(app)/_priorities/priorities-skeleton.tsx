import { TableSkeleton } from "@/components/table-skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  METRIC_GRID,
  NEEDS_ACTION,
  ORDERS_TODAY,
  PrioritiesHeader,
  Section,
} from "./layout-parts";

/** Same box as MetricCard (label, value, hint line heights), so the cards don't jump in. */
function MetricCardSkeleton() {
  return (
    <Card size="sm" aria-hidden="true">
      <CardContent className="flex flex-col gap-1">
        <div className="flex h-4 items-center">
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="flex h-8 items-center">
          <Skeleton className="h-6 w-28" />
        </div>
        <div className="flex h-4 items-center">
          <Skeleton className="h-3 w-32" />
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Suspense fallback for the home page. The static parts (title, section headings, the
 * explanation line) are real text; only the data is a placeholder.
 */
export function PrioritiesSkeleton() {
  return (
    <>
      <PrioritiesHeader asOf={<Skeleton className="h-4 w-36" />} />
      <div className="flex flex-col gap-8">
        <div className={METRIC_GRID}>
          {Array.from({ length: 4 }, (_, i) => (
            <MetricCardSkeleton key={i} />
          ))}
        </div>
        <Section {...NEEDS_ACTION} actions={<Skeleton className="h-8 w-96 rounded-lg" />}>
          <TableSkeleton rows={8} columns={6} />
        </Section>
        <Section {...ORDERS_TODAY}>
          <TableSkeleton rows={3} columns={6} />
        </Section>
      </div>
    </>
  );
}
