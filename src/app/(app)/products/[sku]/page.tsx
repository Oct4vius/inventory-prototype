import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ProductDetailSkeleton } from "./_components/product-detail-skeleton";
import { ProductDetailView } from "./_components/product-detail-view";

/**
 * Product page: what to reorder, from whom, and why.
 * The back link is static and prerenders into the shell (Cache Components);
 * the SKU from the URL is request data, so everything that reads it streams in under Suspense.
 */
export default function ProductPage({ params }: PageProps<"/products/[sku]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/"
        className="-ml-1 flex w-fit items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Priorities
      </Link>

      <Suspense fallback={<ProductDetailSkeleton />}>
        <ProductDetailView params={params} />
      </Suspense>
    </div>
  );
}
