import type { BusinessRules } from "@/config/business-rules";
import type { AbcClass } from "@/domain/abc";
import type { IsoDate } from "@/domain/model";
import type { CatalogReaders } from "./product-contexts";

/**
 * Catalog-wide lookups for "Ask the data": find products and compare suppliers.
 * Every figure is computed by domain functions; this service only filters, sorts and caps.
 * CONTRACT (wave 3): signatures fixed by the orchestrator; bodies implemented by agent A.
 */

export type ProductSortKey = "revenue" | "daysOfCover" | "onHand";

export type ProductFilter = {
  /** Case-insensitive match on SKU or name. */
  query?: string;
  /** Exact category, case-insensitive. */
  category?: string;
  abcClass?: AbcClass;
  /** revenue: highest first; daysOfCover: lowest first (no demand last); onHand: highest first. */
  sortBy: ProductSortKey;
  limit: number;
};

export type ProductSummary = {
  sku: string;
  name: string;
  category: string;
  abcClass: AbcClass;
  onHand: number;
  /** null when there is no demand. */
  daysOfCover: number | null;
  /** Forecast units per day. */
  dailyUnits: number;
  units365d: number;
  revenue365dUsd: number;
  /** At or below the reorder point with demand (same rule as the product page). */
  needsReorder: boolean;
};

export type ProductList = {
  asOf: IsoDate;
  /** Products matching the filter before the limit. */
  matched: number;
  products: ProductSummary[];
};

export type SupplierSummary = {
  code: string;
  name: string;
  country: string;
  paymentTermsDays: number;
  /** Share of received POs on or before the expected date; the configured default when history is too short. */
  onTimeRate: number;
  avgDaysLate: number;
  receivedPOs: number;
  openPOs: number;
  openLatePOs: number;
  /** True when there were too few POs and the default reliability is assumed. */
  usesDefaultReliability: boolean;
  /** Products this supplier can supply. */
  productCount: number;
};

export function createCatalogService({ readers, rules }: { readers: CatalogReaders; rules: BusinessRules }) {
  void readers;
  void rules;
  return {
    /** null when there is no data yet. */
    async listProducts(filter: ProductFilter): Promise<ProductList | null> {
      void filter;
      throw new Error("Not implemented (wave 3, agent A)");
    },
    /** Distinct categories, sorted. */
    async listCategories(): Promise<string[]> {
      throw new Error("Not implemented (wave 3, agent A)");
    },
    /** Every supplier, ordered by code. */
    async listSuppliers(): Promise<SupplierSummary[]> {
      throw new Error("Not implemented (wave 3, agent A)");
    },
  };
}

export type CatalogService = ReturnType<typeof createCatalogService>;
