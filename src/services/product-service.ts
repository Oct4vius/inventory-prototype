import type { BusinessRules } from "@/config/business-rules";
import { type AbcClass, abcClasses, annualRevenueBySku } from "@/domain/abc";
import type {
  DemandEstimate,
  PriorityFinding,
  ReorderRecommendation,
} from "@/domain/contracts";
import { type ExcessStock, excessStock } from "@/domain/excess";
import { daysOfCover } from "@/domain/inventory";
import { latePurchaseOrders } from "@/domain/late-orders";
import type {
  DemandStats,
  IsoDate,
  OpenPurchaseOrder,
  Product,
  WeeklySales,
} from "@/domain/model";
import { rankPriorities } from "@/domain/priority";
import { recommendReorder } from "@/domain/recommendation";
import {
  estimatedArrival,
  projectStockout,
  type StockoutProjection,
} from "@/domain/stockout";
import { supplierName } from "@/domain/supplier";
import { type CatalogReaders, loadCatalog } from "./product-contexts";
import { fullWeeks } from "@/domain/weekly-sales";

export type ProductOpenPO = OpenPurchaseOrder & {
  supplierName: string;
  /** Expected date pushed by the supplier's average delay (never before as_of). */
  estimatedArrival: IsoDate;
  /** Days past the expected date; 0 when not late. */
  daysLate: number;
};

export type ProductDetail = {
  asOf: IsoDate;
  product: Product;
  abcClass: AbcClass;
  demand: DemandEstimate;
  /** Raw sales aggregates (e.g. units in the last 365 days, web share). */
  demandStats: DemandStats | null;
  /** Share of the last 365 days' units sold on the website; null without sales. */
  webShare: number | null;
  /** Year-over-year change behind the forecast: trend factor − 1 (0 = flat or not enough history). */
  trendChange: number;
  onHand: number;
  daysOfCover: number | null;
  projection: StockoutProjection;
  excess: ExcessStock | null;
  /** This product's priority findings (empty when nothing needs action). */
  findings: PriorityFinding[];
  /** Soonest estimated arrival first. */
  openPOs: ProductOpenPO[];
  recommendation: ReorderRecommendation;
  /** Display names keyed by supplier code. */
  supplierNames: Record<string, string>;
  /** Full weeks only (Monday to Sunday), oldest first. */
  weeklySales: WeeklySales[];
};

/** One product's page: its numbers, why it is flagged and what to order. */
export function createProductService({
  readers,
  rules,
}: {
  readers: CatalogReaders;
  rules: BusinessRules;
}) {
  return {
    /** null when the SKU does not exist (or there is no data yet). */
    async getDetail(sku: string): Promise<ProductDetail | null> {
      // The whole catalog is loaded: the ABC class depends on every product's revenue.
      const [catalog, weeklySales] = await Promise.all([
        loadCatalog(readers, rules),
        readers.demand.weeklySales(sku),
      ]);
      const ctx = catalog?.contexts.find((c) => c.product.sku === sku);
      if (!catalog || !ctx) return null;

      const classes = abcClasses(
        annualRevenueBySku(
          catalog.contexts.map((c) => c.product),
          catalog.demandStats,
        ),
        rules,
      );
      const lateDays = new Map(
        latePurchaseOrders(ctx.openPOs, ctx.asOf).map((po) => [
          po.poNumber,
          po.daysLate,
        ]),
      );
      const openPOs = ctx.openPOs
        .map((po) => ({
          ...po,
          supplierName: supplierName(ctx, po.supplierCode),
          estimatedArrival: estimatedArrival(po, ctx, rules),
          daysLate: lateDays.get(po.poNumber) ?? 0,
        }))
        .sort(
          (a, b) =>
            a.estimatedArrival.localeCompare(b.estimatedArrival) ||
            a.poNumber.localeCompare(b.poNumber),
        );

      const demandStats =
        catalog.demandStats.find((s) => s.sku === sku) ?? null;
      return {
        asOf: ctx.asOf,
        product: ctx.product,
        abcClass: classes[sku],
        demand: ctx.demand,
        demandStats,
        webShare:
          demandStats && demandStats.units365d > 0
            ? demandStats.webUnits365d / demandStats.units365d
            : null,
        trendChange: ctx.demand.trendFactor - 1,
        onHand: ctx.position.onHand,
        daysOfCover: daysOfCover(ctx.position.onHand, ctx.demand.dailyUnits),
        projection: projectStockout(ctx, rules),
        excess: excessStock(ctx, rules),
        findings: rankPriorities([ctx], rules)[0]?.findings ?? [],
        openPOs,
        recommendation: recommendReorder(ctx, rules),
        supplierNames: ctx.supplierNames,
        weeklySales: fullWeeks(
          weeklySales,
          demandStats?.firstSaleDate ?? null,
          ctx.asOf,
        ),
      };
    },
  };
}

export type ProductService = ReturnType<typeof createProductService>;
