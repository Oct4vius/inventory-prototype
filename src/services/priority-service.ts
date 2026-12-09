import type { BusinessRules } from "@/config/business-rules";
import type { PriorityItem, ProductContext } from "@/domain/contracts";
import { daysOfCover } from "@/domain/inventory";
import { latePurchaseOrders } from "@/domain/late-orders";
import type { IsoDate } from "@/domain/model";
import { rankPriorities } from "@/domain/priority";
import { excessRule } from "@/domain/priority/excess-rule";
import { stockoutRule } from "@/domain/priority/stockout-rule";
import { recommendReorder } from "@/domain/recommendation";
import { supplierName } from "@/domain/supplier";
import { type CatalogReaders, loadCatalog } from "./product-contexts";

/** A product at or below its reorder point that is not (yet) a money risk: place the order today. */
export type OrderToPlace = {
  sku: string;
  name: string;
  category: string;
  daysOfCover: number | null;
  orderQty: number;
  supplierCode: string;
  supplierName: string;
  orderCostUsd: number;
  expectedArrival: IsoDate;
};

export type PriorityOverview = {
  /** Reference date of the data; null when the database is empty. */
  asOf: IsoDate | null;
  productCount: number;
  /** Products that need action, highest money impact first. */
  items: PriorityItem[];
  /** Reorders due today on products that are not in `items`; least cover first. */
  ordersToPlace: OrderToPlace[];
  /**
   * The order to place today for each product in `items` that needs one, by SKU (an excess-stock
   * product, or one whose open PO already covers it, has none). Same recommendation as its product page.
   */
  priorityOrders: Record<string, OrderToPlace>;
  totals: {
    /**
     * Sum of the stock-out findings (each product counted once). Late-supplier findings are not added:
     * their impact is the same revenue at risk, and it is above $0 only when the stock-out rule fires too.
     */
    revenueAtRiskUsd: number;
    /** Sum of the excess-stock findings. */
    cashTiedUpUsd: number;
    latePurchaseOrders: number;
    /** Average days past the expected date of the late POs; null when none is late. */
    avgDaysLate: number | null;
  };
};

const EMPTY_OVERVIEW: PriorityOverview = {
  asOf: null,
  productCount: 0,
  items: [],
  ordersToPlace: [],
  priorityOrders: {},
  totals: {
    revenueAtRiskUsd: 0,
    cashTiedUpUsd: 0,
    latePurchaseOrders: 0,
    avgDaysLate: null,
  },
};

/** Sum of one rule's findings across the items, so the cards add up to the table. */
function sumFindings(items: PriorityItem[], ruleId: string): number {
  return items.reduce(
    (total, item) =>
      total +
      item.findings
        .filter((f) => f.ruleId === ruleId)
        .reduce((s, f) => s + f.impactUsd, 0),
    0,
  );
}

/** The order to place today for one product, or null when it needs none (or nothing to order). */
function orderToday(
  ctx: ProductContext,
  rules: BusinessRules,
): OrderToPlace | null {
  const { needsReorder, chosen } = recommendReorder(ctx, rules);
  if (!needsReorder || !chosen || chosen.orderQty === 0) return null;
  return {
    sku: ctx.product.sku,
    name: ctx.product.name,
    category: ctx.product.category,
    daysOfCover: daysOfCover(ctx.position.onHand, ctx.demand.dailyUnits),
    orderQty: chosen.orderQty,
    supplierCode: chosen.supplierCode,
    supplierName: supplierName(ctx, chosen.supplierCode),
    orderCostUsd: chosen.orderCostUsd,
    expectedArrival: chosen.expectedArrival,
  };
}

function ordersToPlace(
  contexts: ProductContext[],
  flagged: Set<string>,
  rules: BusinessRules,
): OrderToPlace[] {
  const orders = contexts
    .filter((ctx) => !flagged.has(ctx.product.sku))
    .map((ctx) => orderToday(ctx, rules))
    .filter((order) => order !== null);
  const cover = (o: OrderToPlace) => o.daysOfCover ?? Number.POSITIVE_INFINITY;
  return orders.sort(
    (a, b) => cover(a) - cover(b) || a.sku.localeCompare(b.sku),
  );
}

/** The home page: what needs action today, ranked by money impact. */
export function createPriorityService({
  readers,
  rules,
}: {
  readers: CatalogReaders;
  rules: BusinessRules;
}) {
  return {
    async getOverview(): Promise<PriorityOverview> {
      const catalog = await loadCatalog(readers, rules);
      if (!catalog) return EMPTY_OVERVIEW;

      const items = rankPriorities(catalog.contexts, rules);
      const flagged = new Set(items.map((i) => i.sku));
      const priorityOrders: Record<string, OrderToPlace> = {};
      for (const ctx of catalog.contexts) {
        const order = flagged.has(ctx.product.sku)
          ? orderToday(ctx, rules)
          : null;
        if (order) priorityOrders[order.sku] = order;
      }
      const late = latePurchaseOrders(
        catalog.contexts.flatMap((ctx) => ctx.openPOs),
        catalog.asOf,
      );
      return {
        asOf: catalog.asOf,
        productCount: catalog.contexts.length,
        items,
        ordersToPlace: ordersToPlace(catalog.contexts, flagged, rules),
        priorityOrders,
        totals: {
          revenueAtRiskUsd: sumFindings(items, stockoutRule.id),
          cashTiedUpUsd: sumFindings(items, excessRule.id),
          latePurchaseOrders: late.length,
          avgDaysLate: late.length
            ? late.reduce((s, po) => s + po.daysLate, 0) / late.length
            : null,
        },
      };
    },
  };
}

export type PriorityService = ReturnType<typeof createPriorityService>;
