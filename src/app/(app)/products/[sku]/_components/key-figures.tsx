import { MetricCard } from "@/components/metric-card";
import { formatDaysOfCover, formatPercent, formatSignedPercent, formatUnits } from "@/lib/format";
import type { ProductDetail } from "@/services/product-service";

/** The year-over-year change behind the forecast (computed by the service), as a hint. */
function trendHint({ demand, trendChange }: ProductDetail): string {
  if (demand.isNewProduct) return "New product: low-confidence forecast";
  if (trendChange === 0) return "No year-over-year adjustment";
  const change = formatSignedPercent(trendChange);
  return change === "0%" ? "Flat vs last year" : `${change} vs last year`;
}

function webShareHint({ webShare }: ProductDetail): string {
  return webShare === null ? "No sales in the last 365 days" : `${formatPercent(webShare)} sold on the website`;
}

export function KeyFigures({ detail }: { detail: ProductDetail }) {
  const { onHand, daysOfCover, demand, demandStats } = detail;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <MetricCard label="On hand" value={`${formatUnits(onHand)} units`} />
      <MetricCard label="Days of cover" value={formatDaysOfCover(daysOfCover)} hint="On hand ÷ forecast units/day" />
      <MetricCard label="Forecast units/day" value={formatUnits(demand.dailyUnits)} hint={trendHint(detail)} />
      <MetricCard
        label="Units sold, last 365 days"
        value={formatUnits(demandStats?.units365d ?? 0)}
        hint={webShareHint(detail)}
      />
    </div>
  );
}
