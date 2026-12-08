import { cn } from "@/lib/utils";

/** Product mark: three stock bars, the last one low. Decorative, so hidden from screen readers. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-6", className)}>
      <rect width="24" height="24" rx="6" className="fill-foreground" />
      <rect x="6" y="7" width="3" height="11" rx="1" className="fill-background" />
      <rect x="10.5" y="10" width="3" height="8" rx="1" className="fill-background" />
      <rect x="15" y="14" width="3" height="4" rx="1" className="fill-critical" />
    </svg>
  );
}
