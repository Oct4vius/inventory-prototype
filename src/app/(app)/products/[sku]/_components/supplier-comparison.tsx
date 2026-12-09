import type { ReactNode } from "react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import type { SupplierOptionEvaluation } from "@/domain/contracts";
import {
  formatDate,
  formatDayCount,
  formatPercent,
  formatUnits,
  formatUsd,
} from "@/lib/format";
import type { ProductDetail } from "@/services/product-service";
import { Section } from "./section";

/** Two stacked lines in one cell: the figure, then its context. */
function Stacked({ main, sub }: { main: ReactNode; sub: ReactNode }) {
  return (
    <div className="flex flex-col">
      <span>{main}</span>
      <span className="text-xs text-muted-foreground">{sub}</span>
    </div>
  );
}

function columnsFor(
  detail: ProductDetail,
  priced: boolean,
): DataTableColumn<SupplierOptionEvaluation>[] {
  const { recommendation, supplierNames } = detail;
  const chosenCode = recommendation.chosen?.supplierCode;

  // Open/closed: one column per registered cost factor, read from the data, never hard-coded.
  const costColumns: DataTableColumn<SupplierOptionEvaluation>[] = (
    recommendation.options[0]?.costs ?? []
  ).map((line) => ({
    key: `cost-${line.factorKey}`,
    header: line.label,
    align: "right",
    render: (option) =>
      formatUsd(
        option.costs.find((c) => c.factorKey === line.factorKey)?.usd ?? 0,
      ),
  }));

  const supplierFacts: DataTableColumn<SupplierOptionEvaluation>[] = [
    {
      key: "supplier",
      header: "Supplier",
      render: (option) => (
        <div className="flex items-center gap-2">
          <span
            className={
              option.supplierCode === chosenCode ? "font-semibold" : undefined
            }
          >
            {supplierNames[option.supplierCode] ?? option.supplierCode}
          </span>
          {option.supplierCode === chosenCode && (
            <Badge variant="secondary">Recommended</Badge>
          )}
        </div>
      ),
    },
    {
      key: "quote",
      header: "Unit cost · MOQ",
      align: "right",
      render: (option) => (
        <Stacked
          main={formatUsd(option.unitCost, { cents: true })}
          sub={`MOQ ${formatUnits(option.moq)}`}
        />
      ),
    },
    {
      key: "arrival",
      header: "Expected arrival",
      align: "right",
      render: (option) => (
        <Stacked
          main={formatDate(option.expectedArrival)}
          sub={`${formatDayCount(option.leadTimeDays)} quoted`}
        />
      ),
    },
    {
      key: "reliability",
      header: "Reliability",
      render: (option) => {
        const r = option.reliability;
        return (
          <Stacked
            main={`${formatPercent(r.onTimeRate)} on time · ${formatDayCount(r.avgDaysLate)} late avg`}
            sub={
              r.isDefault
                ? `Based on ${formatUnits(r.basedOnPOs)} POs: too few, default assumed`
                : `Based on ${formatUnits(r.basedOnPOs)} POs`
            }
          />
        );
      },
    },
  ];
  if (!priced) return supplierFacts;

  return [
    ...supplierFacts,
    {
      key: "order",
      header: "Its own order",
      align: "right",
      render: (option) => (
        <Stacked
          main={`${formatUnits(option.orderQty)} units`}
          sub={formatUsd(option.orderCostUsd)}
        />
      ),
    },
    ...costColumns,
    {
      key: "total",
      header: "Total expected cost",
      align: "right",
      render: (option) => (
        <span className="font-semibold">{formatUsd(option.totalCostUsd)}</span>
      ),
    },
  ];
}

/** Every supplier option, cheapest total first: the recommended one leads. */
export function SupplierComparison({ detail }: { detail: ProductDetail }) {
  const { options } = detail.recommendation;
  if (options.length === 0) return null; // the recommendation already shows the empty state

  const comparisonQty = options[0].comparisonQty;
  // Nothing to order from anyone: there is nothing to price, so only the suppliers' terms are shown.
  const priced = comparisonQty > 0;
  return (
    <Section
      title="Supplier comparison"
      description={
        !priced ? (
          "No order is due, so no supplier is priced. Their current terms:"
        ) : (
          <>
            The lowest total wins. Purchase cost prices every supplier on the
            same{" "}
            <span className="font-medium text-foreground tabular-nums">
              {formatUnits(comparisonQty)} units
            </span>{" "}
            (the largest order among them), so a bigger minimum order
            doesn&apos;t make a supplier look dearer. Expected lost margin is
            the margin on demand not served before the order arrives.
          </>
        )
      }
    >
      <DataTable
        caption="Supplier options for this product, lowest total expected cost first"
        columns={columnsFor(detail, priced)}
        rows={options}
        getRowKey={(option) => option.supplierCode}
        className="max-h-none"
      />
    </Section>
  );
}
