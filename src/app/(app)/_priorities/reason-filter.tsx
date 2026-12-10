"use client";

import Link from "next/link";
import { type MouseEvent, useState } from "react";
import { formatUnits } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReasonOption } from "./reasons";

type ReasonFilterProps = {
  options: ReasonOption[];
  /** The active reason from the URL, or null for All. */
  active: string | null;
  total: number;
};

const ALL = "all";

/** A plain click (not ctrl/cmd/shift/middle, which open a new tab or window). */
function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/**
 * Filter by reason. Plain links to `?reason=<ruleId>`: the server filters, the URL is shareable
 * and the back button works. The clicked option is selected at once (and the old one cleared)
 * while the server filters, so there is only ever one selected option. Color-only change, no
 * motion: it is clicked many times a day.
 */
export function ReasonFilter({ options, active, total }: ReasonFilterProps) {
  const activeKey = active ?? ALL;
  // The option clicked but not yet in the URL. Cleared when the URL catches up (or moves, e.g. Back).
  const [clicked, setClicked] = useState<{ key: string; from: string } | null>(null);
  const selected = clicked !== null && clicked.from === activeKey ? clicked.key : activeKey;

  const links = [
    { key: ALL, href: "/", label: "All", count: total },
    ...options.map((option) => ({
      key: option.ruleId,
      href: `/?reason=${encodeURIComponent(option.ruleId)}`,
      label: option.label,
      count: option.count,
    })),
  ];

  return (
    // One line at any width: on a phone the options scroll sideways instead of wrapping their labels.
    <nav
      aria-label="Filter by reason"
      className="flex h-8 max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5 [scrollbar-width:none]"
    >
      {links.map((link) => {
        const isSelected = link.key === selected;
        return (
          <Link
            key={link.key}
            href={link.href}
            scroll={false}
            onClick={(event) => {
              if (isPlainClick(event)) setClicked({ key: link.key, from: activeKey });
            }}
            aria-current={link.key === activeKey ? "true" : undefined}
            className={cn(
              "flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color,box-shadow] duration-150 ease-out outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              isSelected && "bg-background text-foreground shadow-sm",
            )}
          >
            <span>{link.label}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{formatUnits(link.count)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
