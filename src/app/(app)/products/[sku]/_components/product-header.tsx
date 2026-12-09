import { HowCalculated } from "@/components/how-calculated";
import { PageHeader } from "@/components/page-header";
import { formatDate, formatUsd } from "@/lib/format";
import type { ProductDetail } from "@/services/product-service";

export function ProductHeader({ detail }: { detail: ProductDetail }) {
  const { product, abcClass, asOf } = detail;
  return (
    <PageHeader
      title={product.name}
      description={
        <span className="tabular-nums">
          {product.sku} · {product.category} · Class {abcClass} · {formatUsd(product.unitPrice, { cents: true })} price /{" "}
          {formatUsd(product.unitCost, { cents: true })} standard cost
        </span>
      }
      actions={
        <>
          <p className="text-xs text-muted-foreground tabular-nums">
            Data as of <span className="font-medium text-foreground">{formatDate(asOf, { withYear: true })}</span>
          </p>
          <HowCalculated topic="recommendation" />
        </>
      }
    />
  );
}
