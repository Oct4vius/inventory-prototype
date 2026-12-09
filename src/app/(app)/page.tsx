import { Suspense } from "react";
import { PrioritiesContent } from "./_priorities/priorities-content";
import { PrioritiesSkeleton } from "./_priorities/priorities-skeleton";

/**
 * Home: the Priority view the operations lead opens every morning.
 * Not async: the session, the data and `searchParams` are read inside the Suspense boundary,
 * so the frame renders at once and the data streams in (Cache Components).
 */
export default function PrioritiesPage({ searchParams }: PageProps<"/">) {
  return (
    <div className="flex flex-col gap-8">
      <Suspense fallback={<PrioritiesSkeleton />}>
        <PrioritiesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
