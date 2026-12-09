import { MetricCard } from "@/components/metric-card";
import { formatDaysOfCover, formatPercent, formatUnits } from "@/lib/format";
import type { DemandEstimate } from "@/domain/contracts";
import type { DemandStats } from "@/domain/model";
import type { ProductDetail } from "@/services/product-service";

/**
 * The forecast's trend factor as a hint. Display only: trendFactor is computed by the domain;
 * here it is turned into "+12%". Exactly 1 means no adjustment (flat, or not enough history).
 */
function trendHint(demand: DemandEstimate): string {
  if (demand.isNewProduct) return "New product: low-confidence forecast";
  if (demand.trendFactor === 1) return "No year-over-year adjustment";
  const change = demand.trendFactor - 1;
  if (Math.abs(change) < 0.005) return "Flat vs last year";
  return `${change > 0 ? "+" : ""}${formatPercent(change)} vs last year`;
}

/** Share of the last 365 days' units sold on the website (display ratio of two SQL sums). */
function webShareHint(stats: DemandStats | null): string {
  if (!stats || stats.units365d === 0) return "No sales in the last 365 days";
  return `${formatPercent(stats.webUnits365d / stats.units365d)} sold on the website`;
}

export function KeyFigures({ detail }: { detail: ProductDetail }) {
  const { onHand, daysOfCover, demand, demandStats } = detail;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <MetricCard label="On hand" value={`${formatUnits(onHand)} units`} />
      <MetricCard label="Days of cover" value={formatDaysOfCover(daysOfCover)} hint="On hand ÷ forecast units/day" />
      <MetricCard label="Forecast units/day" value={formatUnits(demand.dailyUnits)} hint={trendHint(demand)} />
      <MetricCard
        label="Units sold, last 365 days"
        value={formatUnits(demandStats?.units365d ?? 0)}
        hint={webShareHint(demandStats)}
      />
    </div>
  );
}
