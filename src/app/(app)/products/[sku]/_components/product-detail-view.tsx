import { notFound } from "next/navigation";
import { getServices } from "@/lib/composition";
import { requireUser } from "@/lib/supabase/server";
import { SkuParamSchema } from "../sku";
import { FindingsSection } from "./findings-section";
import { KeyFigures } from "./key-figures";
import { OpenPurchaseOrders } from "./open-purchase-orders";
import { ProductHeader } from "./product-header";
import { RecommendationSection } from "./recommendation-section";
import { SalesSection } from "./sales-section";
import { StockoutSection } from "./stockout-section";
import { SupplierComparison } from "./supplier-comparison";

/**
 * Thin route edge: validate the SKU, check the session, ask the service, lay out the sections.
 * Every figure comes from ProductDetail; the sections only format and arrange it.
 */
export async function ProductDetailView({ params }: { params: Promise<{ sku: string }> }) {
  const parsed = SkuParamSchema.safeParse((await params).sku);
  if (!parsed.success) notFound();

  await requireUser();
  const detail = await (await getServices()).products.getDetail(parsed.data);
  if (!detail) notFound();

  return (
    // A short fade so the skeleton-to-data swap doesn't flash; opacity only, nothing moves.
    <div className="flex flex-col gap-8 animate-in fade-in duration-200 ease-out motion-reduce:animate-none">
      <ProductHeader detail={detail} />
      <KeyFigures detail={detail} />

      <div className="grid items-start gap-8 lg:grid-cols-3">
        <RecommendationSection detail={detail} className="lg:col-span-2" />
        <div className="flex flex-col gap-8">
          <FindingsSection findings={detail.findings} />
          <StockoutSection detail={detail} />
        </div>
      </div>

      <SupplierComparison detail={detail} />
      <SalesSection detail={detail} />
      <OpenPurchaseOrders openPOs={detail.openPOs} />
    </div>
  );
}
