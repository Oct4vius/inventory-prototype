"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/**
 * Lights up the clicked filter while the server filters the list, so the click is
 * acknowledged at once. Always rendered and faded with opacity: no layout shift.
 */
export function PendingHighlight() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-0 rounded-md bg-background shadow-sm transition-opacity duration-150 ease-out",
        pending ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
