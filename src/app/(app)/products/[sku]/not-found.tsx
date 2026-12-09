import { ArrowLeft, PackageSearch } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** Unknown or malformed SKU. */
export default function ProductNotFound() {
  return (
    <EmptyState
      icon={PackageSearch}
      title="Product not found"
      description="There is no product with this SKU. It may have been typed wrong or removed from the catalog."
      action={
        <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <ArrowLeft aria-hidden="true" />
          Back to priorities
        </Link>
      }
    />
  );
}
