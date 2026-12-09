import { CircleCheck, DatabaseZap, PackageCheck } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { MetricCard } from "@/components/metric-card";
import { getServices } from "@/lib/composition";
import { formatDate, formatDayCount, formatUnits, formatUsd } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import { ORDER_COLUMNS, PRIORITY_COLUMNS, productHref } from "./columns";
import {
  METRIC_GRID,
  NEEDS_ACTION,
  ORDERS_TABLE_HEIGHT,
  ORDERS_TODAY,
  PrioritiesHeader,
  Section,
} from "./layout-parts";
import { ReasonFilter } from "./reason-filter";
import { filterByReason, parseReason, reasonOptions } from "./reasons";

/**
 * The data part of the home page. Runs at request time inside the page's Suspense boundary:
 * session check, one call to the priority service, then display only. Every number comes from
 * the service; this component formats and filters, it does no business math.
 */
export async function PrioritiesContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  await requireUser();
  const overview = await (await getServices()).priorities.getOverview();
  const { asOf, items, ordersToPlace, totals, productCount } = overview;

  if (asOf === null) {
    return (
      <>
        <PrioritiesHeader asOf={null} />
        <EmptyState
          icon={DatabaseZap}
          title="No data yet"
          description="There are no sales, stock or purchase orders to analyze. Priorities appear once the data is loaded."
        />
      </>
    );
  }

  // Filter on the server from the URL; an unknown reason falls back to All.
  const options = reasonOptions(items);
  const reason = parseReason((await searchParams).reason, options);
  const rows = filterByReason(items, reason);
  const reasonLabel = options.find((option) => option.ruleId === reason)?.label;

  return (
    <>
      <PrioritiesHeader
        asOf={
          <p className="text-xs text-muted-foreground tabular-nums">
            Data as of <span className="font-medium text-foreground">{formatDate(asOf, { withYear: true })}</span>
          </p>
        }
      />

      {/* Opacity only (no movement), so it stays calm and is fine with reduced motion. */}
      <div className="flex animate-in flex-col gap-8 duration-200 fade-in">
        {/* The cards always show the whole picture; the filter narrows the table only. */}
        <div className={METRIC_GRID}>
          <MetricCard
            label="Revenue at risk"
            value={formatUsd(totals.revenueAtRiskUsd, { compact: true })}
            hint="Lost sales before stock arrives"
          />
          <MetricCard
            label="Cash tied up"
            value={formatUsd(totals.cashTiedUpUsd, { compact: true })}
            hint="Stock beyond the excess-cover limit"
          />
          <MetricCard
            label="Products needing action"
            value={formatUnits(items.length)}
            hint={`of ${formatUnits(productCount)}`}
          />
          <MetricCard
            label="Late purchase orders"
            value={formatUnits(totals.latePurchaseOrders)}
            hint={totals.avgDaysLate === null ? "None past due" : `Avg ${formatDayCount(totals.avgDaysLate)} late`}
          />
        </div>

        <Section
          {...NEEDS_ACTION}
          actions={items.length > 0 && <ReasonFilter options={options} active={reason} total={items.length} />}
        >
          <DataTable
            caption={`Products that need action${reasonLabel ? ` (${reasonLabel})` : ""}, highest money impact first`}
            columns={PRIORITY_COLUMNS}
            rows={rows}
            getRowKey={(item) => item.sku}
            getRowHref={productHref}
            empty={
              <EmptyState
                icon={CircleCheck}
                title="Nothing needs action today"
                description="No product is at risk of running out, holding excess stock or waiting on a late order."
              />
            }
          />
        </Section>

        <Section {...ORDERS_TODAY}>
          <DataTable
            caption="Orders to place today, least days of cover first"
            columns={ORDER_COLUMNS}
            rows={ordersToPlace}
            getRowKey={(order) => order.sku}
            getRowHref={productHref}
            className={ORDERS_TABLE_HEIGHT}
            empty={
              <EmptyState
                icon={PackageCheck}
                title="No orders to place today"
                description="No other product has reached its reorder point."
              />
            }
          />
        </Section>
      </div>
    </>
  );
}
