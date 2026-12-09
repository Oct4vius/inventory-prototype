"use client"; // Error boundaries are Client Components.

import { ErrorState } from "@/components/error-state";

/**
 * Error boundary for the signed-in pages. Shows a generic message and a retry, never the
 * error itself: the real error is logged on the server (and production sends only a digest).
 */
export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorState onRetry={retry} />;
}
