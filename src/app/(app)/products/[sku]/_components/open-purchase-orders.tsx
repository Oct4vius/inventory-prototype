import { Truck, TriangleExclamationPoint } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { formatDate, formatDayCount, formatUnits } from "@/lib/format";
import type { ProductOpenPO } from "@/services/product-service";
import { Section } from "./section";

const COLUMNS: DataTableColumn<ProductOpenPO>[] = [
  { key: "po", header: "PO number", render: (po) => <span className="font-medium">{po.poNumber}</span> },
  { key: "supplier", header: "Supplier", render: (po) => po.supplierName },
  { key: "qty", header: "Quantity", align: "right", render: (po) => `${formatUnits(po.qty)} units` },
  { key: "expected", header: "Expected", align: "right", render: (po) => formatDate(po.expectedAt, { withYear: true }) },
  {
    key: "estimated",
    header: "Estimated arrival",
    align: "right",
    render: (po) => formatDate(po.estimatedArrival, { withYear: true }),
  },
  {
    key: "late",
    header: "Status",
    align: "right",
    // Late is shown with an icon and words, never color alone.
    render: (po) =>
      po.daysLate > 0 ? (
        <span className="inline-flex items-center gap-1 font-medium text-warning">
          <TriangleExclamationPoint className="size-3.5" aria-hidden="true" />
          {formatDayCount(po.daysLate)} late
        </span>
      ) : (
        <span className="text-muted-foreground">On time</span>
      ),
  },
];

export function OpenPurchaseOrders({ openPOs }: { openPOs: ProductOpenPO[] }) {
  return (
    <Section
      title="Open purchase orders"
      description="Estimated arrival adds the supplier's average delay to the expected date."
    >
      <DataTable
        caption="Open purchase orders for this product, soonest estimated arrival first"
        columns={COLUMNS}
        rows={openPOs}
        getRowKey={(po) => po.poNumber}
        className="max-h-none"
        empty={
          <EmptyState
            icon={Truck}
            title="No open purchase orders"
            description="Nothing is on the way for this product."
          />
        }
      />
    </Section>
  );
}
