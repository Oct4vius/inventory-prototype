import { z } from "zod";

/**
 * Domain input model: what the business logic reads.
 * Repositories map database rows (snake_case) to these shapes and validate them with
 * `.parse()` at the boundary, so the domain never depends on the database layout.
 * TypeScript types are inferred from the schemas: one definition, no duplicate interfaces.
 */

/** Calendar date as "YYYY-MM-DD". Strings, not Date objects, to avoid timezone shifts. */
export const IsoDateSchema = z.iso.date();
export type IsoDate = z.infer<typeof IsoDateSchema>;

const sku = z.string().min(1);
const supplierCode = z.string().min(1);
const usd = z.number().nonnegative();
const units = z.number().int().nonnegative();

export const ProductSchema = z.object({
  sku,
  name: z.string(),
  category: z.string(),
  /** Standard cost, used to value stock. */
  unitCost: usd,
  unitPrice: usd,
});
export type Product = z.infer<typeof ProductSchema>;

export const SupplierSchema = z.object({
  code: supplierCode,
  name: z.string(),
  country: z.string(),
  paymentTermsDays: units,
});
export type Supplier = z.infer<typeof SupplierSchema>;

/** One way to buy a product: a supplier's quote for it. */
export const ProductSupplierOptionSchema = z.object({
  sku,
  supplierCode,
  unitCost: usd,
  moq: z.number().int().positive(),
  /** Quoted lead time. */
  leadTimeDays: z.number().int().positive(),
});
export type ProductSupplierOption = z.infer<typeof ProductSupplierOptionSchema>;

/** Supplier facts plus aggregates of its purchase-order history (from v_supplier_po_stats). */
export const SupplierPoStatsSchema = SupplierSchema.extend({
  receivedCount: units,
  onTimeCount: units,
  /** Average days late across received POs; early deliveries count as 0. */
  avgDaysLate: z.number().nonnegative(),
  /** Std dev of (received - expected) in days: lead-time variability. */
  delaySdDays: z.number().nonnegative(),
  openCount: units,
  openLateCount: units,
});
export type SupplierPoStats = z.infer<typeof SupplierPoStatsSchema>;

/** Sales aggregates for one product, windows ending the day before as_of (from v_product_demand). */
export const DemandStatsSchema = z.object({
  sku,
  units28d: units,
  units90d: units,
  /** Units in days 366 to 455 before as_of (the last 90 days, one year earlier), for the trend factor. */
  units90dYearAgo: units,
  units365d: units,
  webUnits365d: units,
  /** Std dev of daily units over the last 90 days (days without sales count as 0). */
  dailySd90d: z.number().nonnegative(),
  /** null when the product has never sold. */
  firstSaleDate: IsoDateSchema.nullable(),
});
export type DemandStats = z.infer<typeof DemandStatsSchema>;

export const InventoryPositionSchema = z.object({
  sku,
  onHand: units,
  asOf: IsoDateSchema,
});
export type InventoryPosition = z.infer<typeof InventoryPositionSchema>;

export const OpenPurchaseOrderSchema = z.object({
  poNumber: z.string().min(1),
  sku,
  supplierCode,
  qty: z.number().int().positive(),
  unitCost: usd,
  orderedAt: IsoDateSchema,
  expectedAt: IsoDateSchema,
});
export type OpenPurchaseOrder = z.infer<typeof OpenPurchaseOrderSchema>;

export const WeeklySalesSchema = z.object({
  sku,
  /** Monday of the week. */
  weekStart: IsoDateSchema,
  retailUnits: units,
  webUnits: units,
});
export type WeeklySales = z.infer<typeof WeeklySalesSchema>;
