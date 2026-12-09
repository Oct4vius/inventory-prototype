import type { ReactNode } from "react";
import { HowCalculated } from "@/components/how-calculated";
import { PageHeader } from "@/components/page-header";

/**
 * Pieces shared by the real page and its loading skeleton, so both have the same frame
 * and nothing moves when the data streams in.
 */

/** Page title row. `asOf` is the "Data as of" line, or its placeholder while loading. */
export function PrioritiesHeader({ asOf }: { asOf: ReactNode }) {
  return (
    <PageHeader
      title="Priorities"
      description="Products that need action today, ranked by money impact."
      actions={
        <>
          {asOf}
          <HowCalculated topic="priorities" />
        </>
      }
    />
  );
}

type SectionProps = {
  id: string;
  title: string;
  description?: string;
  /** Right-aligned controls, e.g. the reason filter. */
  actions?: ReactNode;
  children: ReactNode;
};

/** A titled block of the page (heading, optional one-line explanation, content). */
export function Section({ id, title, description, actions, children }: SectionProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex min-h-8 flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={id} className="text-base font-semibold tracking-tight">
            {title}
          </h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export const NEEDS_ACTION = { id: "needs-action", title: "Needs action" } as const;

export const ORDERS_TODAY = {
  id: "orders-today",
  title: "Orders to place today",
  description:
    "At or below their reorder point. No money at risk yet, but the order must go out today to arrive in time.",
} as const;

/** Metric cards: 2 columns on small screens, 4 in a row on a laptop. */
export const METRIC_GRID = "grid grid-cols-2 gap-4 lg:grid-cols-4";

/** The orders table is short by nature: cap it so the page has one main scroll area. */
export const ORDERS_TABLE_HEIGHT = "max-h-96";
