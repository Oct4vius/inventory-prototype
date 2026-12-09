import { ChartNoAxesColumn } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { formatDate, formatUnits } from "@/lib/format";
import type { ProductDetail } from "@/services/product-service";
import { Section } from "./section";
import { WeeklySalesChart } from "./weekly-sales-chart";

export function SalesSection({ detail }: { detail: ProductDetail }) {
  const { weeklySales, demandStats } = detail;

  if (weeklySales.length === 0) {
    return (
      <Section title="Weekly sales">
        <EmptyState icon={ChartNoAxesColumn} title="No sales yet" description="This product has no sales history." />
      </Section>
    );
  }

  const from = formatDate(weeklySales[0].weekStart, { withYear: true });
  const to = formatDate(weeklySales[weeklySales.length - 1].weekStart, { withYear: true });
  // Spoken in place of the bars, for screen readers.
  const summary =
    `Weekly units sold, retail and web stacked, ${weeklySales.length} weeks from ${from} to ${to}. ` +
    `${formatUnits(demandStats?.units365d ?? 0)} units sold in the last 365 days.`;

  return (
    <Section title="Weekly sales" description={`Units sold per week, retail and web, ${from} to ${to}.`}>
      <div className="rounded-xl border bg-card p-4">
        <WeeklySalesChart weeks={weeklySales} summary={summary} />
      </div>
    </Section>
  );
}
