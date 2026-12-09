"use client";

import { ErrorState } from "@/components/error-state";

/** Generic on purpose: the real error is logged on the server, never shown here. */
export default function ProductError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <ErrorState
      title="This product couldn't be loaded"
      description="Something went wrong while loading its data. Try again in a moment."
      onRetry={retry}
    />
  );
}
