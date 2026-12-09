import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

type SectionProps = {
  title: string;
  description?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A titled block of the product page; the heading labels the region for screen readers. */
export function Section({ title, description, className, children }: SectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-col gap-0.5">
        <h2 id={headingId} className="text-sm font-semibold tracking-tight">
          {title}
        </h2>
        {description && <p className="text-sm text-pretty text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** One labelled figure inside a card: label on the left, value on the right. */
export function Fact({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex flex-col items-end text-right">
        <span className="text-sm font-medium tabular-nums">{value}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </dd>
    </div>
  );
}
