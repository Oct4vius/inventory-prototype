// TEMPORARY: replaced by the Priority view in wave 2
// Static sample rows only, to review the shell and the shared components. No real data.
import { CircleCheck } from "lucide-react";
import type { PriorityItem } from "@/domain/contracts";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { MetricCard } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { ReasonChip } from "@/components/reason-chip";
import { TableSkeleton } from "@/components/table-skeleton";
import { formatDaysOfCover, formatUnits, formatUsd } from "@/lib/format";

const SAMPLE_ITEMS: PriorityItem[] = [
  {
    sku: "SKU-1042",
    name: "Cold Brew Concentrate 32oz",
    category: "Beverages",
    onHand: 140,
    daysOfCover: 4.2,
    impactUsd: 48_200,
    findings: [
      { ruleId: "stockout-risk", label: "Stock-out risk", tone: "critical", impactUsd: 48_200, impactLabel: "Revenue at risk", summary: "Runs out Dec 12; next PO arrives Dec 29 (17 days short)" },
      { ruleId: "late-supplier", label: "Late supplier", tone: "warning", impactUsd: 12_900, impactLabel: "Revenue at risk", summary: "PO-881 is 6 days late" },
    ],
  },
  {
    sku: "SKU-2210",
    name: "Oat Granola Clusters 12oz",
    category: "Pantry",
    onHand: 9_800,
    daysOfCover: 212,
    impactUsd: 31_400,
    findings: [
      { ruleId: "excess-stock", label: "Excess stock", tone: "warning", impactUsd: 31_400, impactLabel: "Cash tied up", summary: "212 days of cover vs a 90-day limit" },
    ],
  },
  {
    sku: "SKU-0877",
    name: "Sparkling Yuzu 6-pack",
    category: "Beverages",
    onHand: 0,
    daysOfCover: 0,
    impactUsd: 22_750,
    findings: [
      { ruleId: "stockout-risk", label: "Stock-out risk", tone: "critical", impactUsd: 22_750, impactLabel: "Revenue at risk", summary: "Out of stock today; no open PO" },
    ],
  },
  {
    sku: "SKU-3301",
    name: "Seasonal Gift Tin",
    category: "Gifts",
    onHand: 1_250,
    daysOfCover: null,
    impactUsd: 9_300,
    findings: [
      { ruleId: "excess-stock", label: "Excess stock", tone: "info", impactUsd: 9_300, impactLabel: "Cash tied up", summary: "No sales in the last 90 days" },
    ],
  },
];

const COLUMNS: DataTableColumn<PriorityItem>[] = [
  {
    key: "product",
    header: "Product",
    render: (item) => (
      <div className="flex flex-col">
        <span className="font-medium">{item.name}</span>
        <span className="text-xs text-muted-foreground">
          {item.sku} · {item.category}
        </span>
      </div>
    ),
  },
  {
    key: "reasons",
    header: "Why",
    render: (item) => (
      <div className="flex flex-wrap gap-1.5">
        {item.findings.map((finding) => (
          <ReasonChip key={finding.ruleId} label={finding.label} tone={finding.tone} />
        ))}
      </div>
    ),
  },
  {
    key: "summary",
    header: "What's happening",
    render: (item) => <span className="text-muted-foreground">{item.findings[0].summary}</span>,
  },
  { key: "impact", header: "Impact", align: "right", render: (item) => <span className="font-medium">{formatUsd(item.impactUsd)}</span> },
  { key: "onHand", header: "On hand", align: "right", render: (item) => formatUnits(item.onHand) },
  { key: "cover", header: "Days of cover", align: "right", render: (item) => formatDaysOfCover(item.daysOfCover) },
];

export default function PlaceholderHomePage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Priorities"
        description="Products that need action today, ranked by money impact. Sample data: design preview only."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Revenue at risk" value={formatUsd(71_000, { compact: true })} hint="Next 30 days, 2 products" />
        <MetricCard label="Cash tied up" value={formatUsd(40_700, { compact: true })} hint="Stock beyond 90 days of cover" />
        <MetricCard label="Products needing action" value={formatUnits(4)} hint="of 200 active" />
        <MetricCard label="Late purchase orders" value={formatUnits(1)} hint="Avg 6 days late" />
      </div>

      <DataTable
        caption="Products that need action, highest money impact first"
        columns={COLUMNS}
        rows={SAMPLE_ITEMS}
        getRowKey={(item) => item.sku}
        getRowHref={(item) => `/products/${item.sku}`}
      />

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-medium text-muted-foreground">Shared states (preview)</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <EmptyState icon={CircleCheck} title="Nothing needs action today" description="Every product has enough stock and no supplier is late." />
          <ErrorState />
        </div>
        <TableSkeleton rows={3} columns={6} />
      </section>
    </div>
  );
}
