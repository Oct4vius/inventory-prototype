import type { BusinessRules } from "@/config/business-rules";
import { type AbcClass, abcClasses, annualRevenueBySku } from "@/domain/abc";
import { daysOfCover } from "@/domain/inventory";
import type { IsoDate } from "@/domain/model";
import { reliabilityByCode } from "@/domain/product-context";
import { recommendReorder } from "@/domain/recommendation";
import { type CatalogReaders, loadCatalog } from "./product-contexts";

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

/**
 * One comparator per sort key, each ending on the SKU so the order is deterministic.
 * Open/closed: a new sort key is a new entry, not a new branch.
 */
const SORTERS: Record<ProductSortKey, (a: ProductSummary, b: ProductSummary) => number> = {
  revenue: (a, b) => b.revenue365dUsd - a.revenue365dUsd || a.sku.localeCompare(b.sku),
  // No demand (null cover) never runs out: last.
  daysOfCover: (a, b) =>
    (a.daysOfCover ?? Number.POSITIVE_INFINITY) - (b.daysOfCover ?? Number.POSITIVE_INFINITY) ||
    a.sku.localeCompare(b.sku),
  onHand: (a, b) => b.onHand - a.onHand || a.sku.localeCompare(b.sku),
};

function matchesFilter(product: ProductSummary, filter: ProductFilter): boolean {
  const query = filter.query?.trim().toLowerCase();
  if (query && !product.sku.toLowerCase().includes(query) && !product.name.toLowerCase().includes(query)) {
    return false;
  }
  const category = filter.category?.trim().toLowerCase();
  if (category && product.category.toLowerCase() !== category) return false;
  return !filter.abcClass || product.abcClass === filter.abcClass;
}

export function createCatalogService({ readers, rules }: { readers: CatalogReaders; rules: BusinessRules }) {
  return {
    /** null when there is no data yet. */
    async listProducts(filter: ProductFilter): Promise<ProductList | null> {
      const catalog = await loadCatalog(readers, rules);
      if (!catalog) return null;

      // Revenue and ABC classes over the whole catalog (as the product page does), before any filter.
      const revenue = annualRevenueBySku(
        catalog.contexts.map((ctx) => ctx.product),
        catalog.demandStats,
      );
      const classes = abcClasses(revenue, rules);
      const units365d = new Map(catalog.demandStats.map((s) => [s.sku, s.units365d]));

      const summaries: ProductSummary[] = catalog.contexts.map((ctx) => ({
        sku: ctx.product.sku,
        name: ctx.product.name,
        category: ctx.product.category,
        abcClass: classes[ctx.product.sku],
        onHand: ctx.position.onHand,
        daysOfCover: daysOfCover(ctx.position.onHand, ctx.demand.dailyUnits),
        dailyUnits: ctx.demand.dailyUnits,
        units365d: units365d.get(ctx.product.sku) ?? 0,
        revenue365dUsd: revenue[ctx.product.sku],
        // The same recommendation the product page shows, so "needs reorder" never disagrees.
        needsReorder: recommendReorder(ctx, rules).needsReorder,
      }));

      const matching = summaries.filter((p) => matchesFilter(p, filter)).sort(SORTERS[filter.sortBy]);
      return { asOf: catalog.asOf, matched: matching.length, products: matching.slice(0, filter.limit) };
    },

    /** Distinct categories, sorted. */
    async listCategories(): Promise<string[]> {
      const products = await readers.products.list();
      return [...new Set(products.map((p) => p.category))].sort((a, b) => a.localeCompare(b));
    },

    /** Every supplier, ordered by code. */
    async listSuppliers(): Promise<SupplierSummary[]> {
      const [stats, options] = await Promise.all([
        readers.suppliers.listPoStats(),
        readers.suppliers.listOptions(),
      ]);
      // The same reliability the recommendation uses: the defaults when the history is too short.
      const reliability = reliabilityByCode(stats, rules);
      const skusBySupplier = new Map<string, Set<string>>();
      for (const option of options) {
        const skus = skusBySupplier.get(option.supplierCode) ?? new Set<string>();
        skusBySupplier.set(option.supplierCode, skus.add(option.sku));
      }

      return stats
        .map((s) => ({
          code: s.code,
          name: s.name,
          country: s.country,
          paymentTermsDays: s.paymentTermsDays,
          onTimeRate: reliability[s.code].onTimeRate,
          avgDaysLate: reliability[s.code].avgDaysLate,
          receivedPOs: s.receivedCount,
          openPOs: s.openCount,
          openLatePOs: s.openLateCount,
          usesDefaultReliability: reliability[s.code].isDefault,
          productCount: skusBySupplier.get(s.code)?.size ?? 0,
        }))
        .sort((a, b) => a.code.localeCompare(b.code));
    },
  };
}

export type CatalogService = ReturnType<typeof createCatalogService>;
