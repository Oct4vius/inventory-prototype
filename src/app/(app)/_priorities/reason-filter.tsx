import Link from "next/link";
import { formatUnits } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PendingHighlight } from "./pending-highlight";
import type { ReasonOption } from "./reasons";

type ReasonFilterProps = {
  options: ReasonOption[];
  /** The active reason, or null for All. */
  active: string | null;
  total: number;
};

/**
 * Filter by reason. Plain links to `?reason=<ruleId>`: the server filters, the URL is shareable
 * and the back button works. Color-only change, no motion: it is clicked many times a day.
 */
export function ReasonFilter({ options, active, total }: ReasonFilterProps) {
  const links = [
    { key: "all", href: "/", label: "All", count: total, isActive: active === null },
    ...options.map((option) => ({
      key: option.ruleId,
      href: `/?reason=${encodeURIComponent(option.ruleId)}`,
      label: option.label,
      count: option.count,
      isActive: option.ruleId === active,
    })),
  ];

  return (
    <nav aria-label="Filter by reason" className="flex h-8 items-center gap-0.5 rounded-lg bg-muted p-0.5">
      {links.map((link) => (
        <Link
          key={link.key}
          href={link.href}
          scroll={false}
          aria-current={link.isActive ? "true" : undefined}
          className={cn(
            "relative flex h-7 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
            link.isActive && "bg-background text-foreground shadow-sm",
          )}
        >
          {!link.isActive && <PendingHighlight />}
          <span className="relative">{link.label}</span>
          <span className="relative text-xs text-muted-foreground tabular-nums">{formatUnits(link.count)}</span>
        </Link>
      ))}
    </nav>
  );
}
