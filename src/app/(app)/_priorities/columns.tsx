import type { DataTableColumn } from "@/components/data-table";
import { ReasonChip } from "@/components/reason-chip";
import type { PriorityItem } from "@/domain/contracts";
import {
  formatDate,
  formatDaysOfCover,
  formatUnits,
  formatUsd,
} from "@/lib/format";
import type { OrderToPlace } from "@/services/priority-service";
import { focusFinding } from "./reasons";

/** Name on top, "SKU · category" below. Used by both tables. */
function ProductCell({
  name,
  sku,
  category,
}: {
  name: string;
  sku: string;
  category: string;
}) {
  return (
    <div className="flex flex-col">
      <span className="font-medium">{name}</span>
      <span className="text-xs text-muted-foreground">
        {sku} · {category}
      </span>
    </div>
  );
}

/** A figure with a small label under it, right-aligned. */
function FigureCell({ value, label }: { value: string; label: string }) {
  return (
    // Right-aligned in the table; left-aligned in the phone's card layout.
    <div className="flex flex-col sm:items-end">
      <span className="font-medium">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

/** A finding's money impact. Zero (e.g. a late PO the stock covers) reads as "none", not "$0 at risk". */
function ImpactCell({
  impactUsd,
  label,
}: {
  impactUsd: number;
  label: string;
}) {
  if (impactUsd === 0) {
    return (
      <div className="flex flex-col text-muted-foreground sm:items-end">
        <span aria-hidden="true">—</span>
        <span className="text-xs">No money at risk</span>
      </div>
    );
  }
  return <FigureCell value={formatUsd(impactUsd)} label={label} />;
}

const productColumn = {
  key: "product",
  header: "Product",
  render: (row: { name: string; sku: string; category: string }) => (
    <ProductCell name={row.name} sku={row.sku} category={row.category} />
  ),
};

export const productHref = (row: { sku: string }) => `/products/${row.sku}`;

/**
 * Ranked table. Read left to right: what, why (chips), what is happening, how much money.
 * The summary and impact describe the row's focus finding: the filtered reason's, or the top one.
 */
export function priorityColumns(
  reason: string | null,
): DataTableColumn<PriorityItem>[] {
  return [
    productColumn,
    {
      key: "reasons",
      header: "Why",
      fullWidth: true,
      render: (item) => (
        <div className="flex flex-wrap gap-1.5 sm:min-w-36">
          {item.findings.map((finding) => (
            <ReasonChip
              key={finding.ruleId}
              label={finding.label}
              tone={finding.tone}
            />
          ))}
        </div>
      ),
    },
    {
      key: "summary",
      header: "What's happening",
      fullWidth: true,
      render: (item) => (
        <p className="text-pretty whitespace-normal text-muted-foreground sm:max-w-md sm:min-w-56">
          {focusFinding(item, reason).summary}
        </p>
      ),
    },
    {
      key: "impact",
      header: "Impact",
      align: "right",
      render: (item) => {
        const finding = focusFinding(item, reason);
        return (
          <ImpactCell
            impactUsd={finding.impactUsd}
            label={finding.impactLabel}
          />
        );
      },
    },
    {
      key: "onHand",
      header: "On hand",
      align: "right",
      render: (item) => formatUnits(item.onHand),
    },
    {
      key: "cover",
      header: "Days of cover",
      align: "right",
      render: (item) => formatDaysOfCover(item.daysOfCover),
    },
  ];
}

/** Reorders due today: what to order, from whom, what it costs and when it lands. */
export const ORDER_COLUMNS: DataTableColumn<OrderToPlace>[] = [
  productColumn,
  {
    key: "cover",
    header: "Days of cover",
    align: "right",
    render: (order) => formatDaysOfCover(order.daysOfCover),
  },
  {
    key: "qty",
    header: "Order qty",
    align: "right",
    render: (order) => formatUnits(order.orderQty),
  },
  {
    key: "supplier",
    header: "Supplier",
    render: (order) => (
      <div className="flex flex-col">
        <span>{order.supplierName}</span>
        <span className="text-xs text-muted-foreground">
          {order.supplierCode}
        </span>
      </div>
    ),
  },
  {
    key: "cost",
    header: "Order cost",
    align: "right",
    render: (order) => formatUsd(order.orderCostUsd),
  },
  {
    key: "arrival",
    header: "Expected arrival",
    align: "right",
    render: (order) => formatDate(order.expectedArrival, { withYear: true }),
  },
];
