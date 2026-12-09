import type { ArrivalSource } from "@/domain/stockout";
import { formatDate, formatDayCount, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductDetail } from "@/services/product-service";
import { Fact, Section } from "./section";

function arrivalSourceText(source: ArrivalSource | null, supplierNames: Record<string, string>): string {
  if (!source) return "No open PO and no supplier on file";
  const name = supplierNames[source.supplierCode] ?? source.supplierCode;
  return source.kind === "po" ? `${source.poNumber} from ${name}` : `If ordered today from ${name}`;
}

/** When stock runs out, when the next stock lands, and what the gap costs (projectStockout). */
export function StockoutSection({ detail }: { detail: ProductDetail }) {
  const { projection, supplierNames } = detail;

  if (projection.stockoutDate === null) {
    return (
      <Section title="Stock-out projection">
        <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
          No recent demand, so the stock on hand does not run out.
        </p>
      </Section>
    );
  }

  const short = projection.gapDays > 0;
  return (
    <Section title="Stock-out projection">
      <dl className="flex flex-col divide-y rounded-xl border bg-card px-4 py-1">
        <Fact label="Runs out" value={formatDate(projection.stockoutDate, { withYear: true })} />
        <Fact
          label="Next arrival"
          value={projection.nextArrivalDate ? formatDate(projection.nextArrivalDate, { withYear: true }) : "None"}
          hint={arrivalSourceText(projection.arrivalSource, supplierNames)}
        />
        <Fact
          label="Days without stock"
          value={<span className={cn(short && "text-critical")}>{formatDayCount(projection.gapDays)}</span>}
        />
        <Fact
          label="Revenue at risk"
          value={<span className={cn(short && "text-critical")}>{formatUsd(projection.revenueAtRiskUsd)}</span>}
        />
      </dl>
    </Section>
  );
}
