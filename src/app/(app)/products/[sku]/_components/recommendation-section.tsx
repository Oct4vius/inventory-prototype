import { CircleCheck, Factory, PackagePlus, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { formatDate, formatUnits, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductDetail } from "@/services/product-service";
import { Fact, Section } from "./section";

type Headline = { text: string; icon: LucideIcon; className: string };

/** The verdict in two words. It mirrors the first reasoning sentence, which the domain writes. */
function headline({ recommendation, demand }: ProductDetail): Headline {
  if (recommendation.needsReorder) return { text: "Reorder now", icon: PackagePlus, className: "text-critical" };
  if (demand.dailyUnits <= 0) {
    return { text: "Not needed: no recent demand", icon: CircleCheck, className: "text-muted-foreground" };
  }
  return { text: "Not needed yet", icon: CircleCheck, className: "text-muted-foreground" };
}

/** The core of the page: how much to order, from whom, and every trade-off in plain words. */
export function RecommendationSection({ detail, className }: { detail: ProductDetail; className?: string }) {
  const { recommendation, supplierNames } = detail;
  const { chosen } = recommendation;

  if (!chosen) {
    return (
      <Section title="Recommendation" className={className}>
        <EmptyState
          icon={Factory}
          title="No supplier on file"
          description="This product has no supplier quote, so no reorder can be recommended. Add a supplier to get a quantity and a cost."
        />
      </Section>
    );
  }

  const verdict = headline(detail);
  const Icon = verdict.icon;
  const supplier = supplierNames[chosen.supplierCode] ?? chosen.supplierCode;

  return (
    <Section title="Recommendation" className={className}>
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-5">
        <div className="flex items-center gap-2.5">
          <Icon className={cn("size-5 shrink-0", verdict.className)} aria-hidden="true" />
          <p className="text-lg font-semibold tracking-tight">{verdict.text}</p>
        </div>

        {/* Nothing to order (stock already covers the horizon): the reasoning sentence says so; no empty figures. */}
        {chosen.orderQty > 0 && (
          // The supplier gets the wider track so a long name fits at 1280px.
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y py-4 xl:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <OrderFigure
              label={recommendation.needsReorder ? "Supplier" : "Supplier, if ordered today"}
              value={supplier}
            />
            <OrderFigure label="Order quantity" value={`${formatUnits(chosen.orderQty)} units`} />
            <OrderFigure label="Order cost" value={formatUsd(chosen.orderCostUsd)} />
            <OrderFigure label="Expected arrival" value={formatDate(chosen.expectedArrival, { withYear: true })} />
          </dl>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">Why</h3>
          {/* Domain sentences, one text node each: never reworded in the UI. */}
          <ul className="flex flex-col gap-2 text-sm text-pretty">
            {recommendation.reasoning.map((sentence) => (
              <li key={sentence} className="flex gap-2.5">
                <span className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden="true" />
                <span>{sentence}</span>
              </li>
            ))}
          </ul>
        </div>

        <dl className="grid divide-y border-t sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:*:px-4 sm:*:first:pl-0 sm:*:last:pr-0">
          <Fact label="Safety stock" value={`${formatUnits(recommendation.safetyStock)} units`} />
          <Fact label="Reorder point" value={`${formatUnits(recommendation.reorderPoint)} units`} />
          <Fact label="On order" value={`${formatUnits(recommendation.onOrder)} units`} />
        </dl>
      </div>
    </Section>
  );
}

function OrderFigure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-base font-semibold tracking-tight break-words tabular-nums">{value}</dd>
    </div>
  );
}
