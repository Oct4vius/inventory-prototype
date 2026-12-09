import type { BusinessRules } from "@/config/business-rules";
import type { ProductContext, SupplierReliability } from "@/domain/contracts";
import { daysBetween } from "@/domain/dates";
import { estimateDemand } from "@/domain/demand";
import type {
  DemandStats,
  OpenPurchaseOrder,
  Product,
  ProductSupplierOption,
  SupplierPoStats,
} from "@/domain/model";
import { supplierReliability } from "@/domain/supplier";
import type { TablesInsert } from "@/lib/database.types";

/**
 * Turns generated rows into the domain's input shapes: the same aggregation the SQL views
 * (v_product_demand, v_supplier_po_stats) do. The seed then asks the real src/domain
 * functions how the app will judge the data, so it never re-implements a business formula.
 */

type PoRow = Omit<TablesInsert<"purchase_orders">, "po_number"> & { po_number?: string };

export function toProduct(row: TablesInsert<"products">): Product {
  return { sku: row.sku, name: row.name, category: row.category, unitCost: row.unit_cost, unitPrice: row.unit_price };
}

export function toOption(row: TablesInsert<"product_suppliers">): ProductSupplierOption {
  return {
    sku: row.sku,
    supplierCode: row.supplier_code,
    unitCost: row.unit_cost,
    moq: row.moq,
    leadTimeDays: row.lead_time_days,
  };
}

export function toOpenPurchaseOrder(row: TablesInsert<"purchase_orders">): OpenPurchaseOrder {
  return {
    poNumber: row.po_number,
    sku: row.sku,
    supplierCode: row.supplier_code,
    qty: row.qty,
    unitCost: row.unit_cost,
    orderedAt: row.ordered_at,
    expectedAt: row.expected_at,
  };
}

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

function stdDevPop(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = sum(values) / values.length;
  return Math.sqrt(sum(values.map((v) => (v - mean) ** 2)) / values.length);
}

/** v_product_demand reads 455 days of sales: the last year plus the 90-day window one year earlier. */
const DEMAND_LOOKBACK_DAYS = 455;

/** Like v_product_demand: windows end the day before as_of; one entry per sku, even without sales. */
export function aggregateDemand(
  skus: string[],
  sales: TablesInsert<"sales_daily">[],
  asOf: string,
): Map<string, DemandStats> {
  // units[sku][k] = units sold k+1 days before as_of, for the last 455 days (365 + the 90-day year-ago window).
  const units = new Map(skus.map((sku) => [sku, new Array<number>(DEMAND_LOOKBACK_DAYS).fill(0)]));
  const webUnits365 = new Map(skus.map((sku) => [sku, 0]));
  const firstSale = new Map<string, string>();

  for (const row of sales) {
    const first = firstSale.get(row.sku);
    if (!first || row.sale_date < first) firstSale.set(row.sku, row.sale_date);
    const daysAgo = daysBetween(row.sale_date, asOf);
    if (daysAgo < 1 || daysAgo > DEMAND_LOOKBACK_DAYS) continue;
    units.get(row.sku)![daysAgo - 1] += row.units;
    if (row.channel === "web" && daysAgo <= 365) {
      webUnits365.set(row.sku, webUnits365.get(row.sku)! + row.units);
    }
  }

  return new Map(
    skus.map((sku) => {
      const daily = units.get(sku)!;
      const firstSaleDate = firstSale.get(sku) ?? null;
      // Std dev over the last 90 days, zero days included, but not before the first sale.
      const sdDays = firstSaleDate ? Math.min(90, daysBetween(firstSaleDate, asOf)) : 0;
      return [
        sku,
        {
          sku,
          units28d: sum(daily.slice(0, 28)),
          units90d: sum(daily.slice(0, 90)),
          units90dYearAgo: sum(daily.slice(365, 455)),
          units365d: sum(daily.slice(0, 365)),
          webUnits365d: webUnits365.get(sku)!,
          dailySd90d: stdDevPop(daily.slice(0, sdDays)),
          firstSaleDate,
        },
      ];
    }),
  );
}

/** Like v_supplier_po_stats. On time = received on or before expected_at. */
export function aggregateSupplierStats(
  suppliers: TablesInsert<"suppliers">[],
  purchaseOrders: PoRow[],
  asOf: string,
): SupplierPoStats[] {
  return suppliers.map((supplier) => {
    const pos = purchaseOrders.filter((po) => po.supplier_code === supplier.code);
    const delays = pos
      .filter((po) => po.status === "received" && po.received_at)
      .map((po) => daysBetween(po.expected_at, po.received_at!));
    const open = pos.filter((po) => po.status === "open");
    return {
      code: supplier.code,
      name: supplier.name,
      country: supplier.country,
      paymentTermsDays: supplier.payment_terms_days,
      receivedCount: delays.length,
      onTimeCount: delays.filter((delay) => delay <= 0).length,
      avgDaysLate: delays.length > 0 ? sum(delays.map((delay) => Math.max(delay, 0))) / delays.length : 0,
      delaySdDays: stdDevPop(delays),
      openCount: open.length,
      openLateCount: open.filter((po) => po.expected_at < asOf).length,
    };
  });
}

/** Reliability per supplier code, through the real domain function. */
export function reliabilityByCode(
  stats: SupplierPoStats[],
  rules: BusinessRules,
): Record<string, SupplierReliability> {
  return Object.fromEntries(stats.map((s) => [s.code, supplierReliability(s, rules)]));
}

/** Revenue of the last 365 days per sku (units x list price), the input of abcClasses. */
export function revenueBySku(
  products: TablesInsert<"products">[],
  demand: Map<string, DemandStats>,
): Record<string, number> {
  return Object.fromEntries(products.map((p) => [p.sku, demand.get(p.sku)!.units365d * p.unit_price]));
}

/** The full seed dataset as the app will see it: one ProductContext per product. */
export function buildProductContexts(
  data: {
    suppliers: TablesInsert<"suppliers">[];
    products: TablesInsert<"products">[];
    productSuppliers: TablesInsert<"product_suppliers">[];
    salesDaily: TablesInsert<"sales_daily">[];
    inventory: TablesInsert<"inventory">[];
    purchaseOrders: TablesInsert<"purchase_orders">[];
  },
  asOf: string,
  rules: BusinessRules,
): ProductContext[] {
  const demand = aggregateDemand(data.products.map((p) => p.sku), data.salesDaily, asOf);
  const reliability = reliabilityByCode(aggregateSupplierStats(data.suppliers, data.purchaseOrders, asOf), rules);
  const supplierNames = Object.fromEntries(data.suppliers.map((s) => [s.code, s.name]));
  const onHand = new Map(data.inventory.map((row) => [row.sku, row.on_hand]));

  return data.products.map((row) => ({
    asOf,
    product: toProduct(row),
    demand: estimateDemand(demand.get(row.sku)!, asOf, rules),
    position: { sku: row.sku, onHand: onHand.get(row.sku) ?? 0, asOf },
    openPOs: data.purchaseOrders
      .filter((po) => po.sku === row.sku && po.status === "open")
      .map(toOpenPurchaseOrder),
    options: data.productSuppliers.filter((o) => o.sku === row.sku).map(toOption),
    reliability,
    supplierNames,
  }));
}
