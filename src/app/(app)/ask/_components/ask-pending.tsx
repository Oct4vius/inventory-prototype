import { TableSkeleton } from "@/components/table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AskedQuestion, READING_WIDTH } from "./ask-section";

/**
 * While Claude works (usually several seconds). The question shows at once, so the click is
 * acknowledged; the status line and skeleton fade in after a short delay (CSS animation-delay),
 * so a fast answer never flashes a placeholder. The skeleton has the shape of an answer.
 */
export function AskPending({ question }: { question: string }) {
  return (
    <div className="flex flex-col gap-8">
      <div className={cn("flex flex-col gap-4", READING_WIDTH)}>
        <AskedQuestion question={question} />
        <div className="animate-in fill-mode-both delay-300 duration-200 ease-out fade-in">
          <div className="flex flex-col gap-3 rounded-xl border bg-card px-5 py-4">
            <p className="text-sm font-medium">Checking the data…</p>
            <p className="text-xs text-muted-foreground">
              Claude picks the data tools, runs them and explains what they return. This takes a few seconds.
            </p>
            <div className="flex flex-col gap-2 pt-1" aria-hidden="true">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        </div>
      </div>
      <div className="animate-in fill-mode-both delay-300 duration-200 ease-out fade-in" aria-hidden="true">
        <TableSkeleton rows={4} columns={5} />
      </div>
    </div>
  );
}
