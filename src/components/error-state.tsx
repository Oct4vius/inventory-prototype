"use client";

import { CircleExclamationPoint, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type ErrorStateProps = {
  title?: string;
  /** Plain words for the user. Never a raw error message or stack trace. */
  description?: string;
  /** e.g. the `retry` prop of an error.tsx boundary. */
  onRetry?: () => void;
};

/**
 * Something failed to load. A client component only because onRetry is a function.
 * The real error is logged on the server; this shows a generic message.
 */
export function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this data. Try again in a moment.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 rounded-xl border px-6 py-12 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-critical/10">
        <CircleExclamationPoint className="size-5 text-critical" aria-hidden="true" />
      </div>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
      )}
    </div>
  );
}
