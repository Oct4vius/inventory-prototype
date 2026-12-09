import type {
  DemandStats,
  InventoryPosition,
  OpenPurchaseOrder,
  Product,
  ProductSupplierOption,
  SupplierPoStats,
  WeeklySales,
} from "@/domain/model";

/** A sku that exists in no dataset, fake or seeded. */
export const UNKNOWN_SKU = "NO-SUCH-SKU";

// A tiny, consistent dataset for the fakes. Arrays are deliberately out of order,
// so the contract tests prove the fakes sort like the database does.
// TOY-300 never sold (new product); supplier GAMMA has options but no POs.

export const products: Product[] = [
  { sku: "TOY-200", name: "Kite", category: "Outdoor", unitCost: 6, unitPrice: 15 },
  { sku: "TOY-100", name: "Puzzle", category: "Games", unitCost: 4.5, unitPrice: 12.99 },
  { sku: "TOY-300", name: "Robot", category: "Electronics", unitCost: 20, unitPrice: 49 },
];

export const demandStats: DemandStats[] = [
  {
    sku: "TOY-300",
    units28d: 0,
    units90d: 0,
    units90dYearAgo: 0,
    units365d: 0,
    webUnits365d: 0,
    dailySd90d: 0,
    firstSaleDate: null,
  },
  {
    sku: "TOY-100",
    units28d: 140,
    units90d: 450,
    units90dYearAgo: 400,
    units365d: 1700,
    webUnits365d: 500,
    dailySd90d: 2.1,
    firstSaleDate: "2025-06-01",
  },
  {
    sku: "TOY-200",
    units28d: 30,
    units90d: 80,
    units90dYearAgo: 120,
    units365d: 400,
    webUnits365d: 40,
    dailySd90d: 0.9,
    firstSaleDate: "2025-06-03",
  },
];

export const weeklySales: WeeklySales[] = [
  { sku: "TOY-100", weekStart: "2026-11-23", retailUnits: 25, webUnits: 10 },
  { sku: "TOY-200", weekStart: "2026-11-16", retailUnits: 7, webUnits: 1 },
  { sku: "TOY-100", weekStart: "2026-11-09", retailUnits: 24, webUnits: 9 },
  { sku: "TOY-100", weekStart: "2026-11-16", retailUnits: 26, webUnits: 8 },
];

export const positions: InventoryPosition[] = [
  { sku: "TOY-200", onHand: 300, asOf: "2026-12-07" },
  { sku: "TOY-300", onHand: 120, asOf: "2026-12-07" },
  { sku: "TOY-100", onHand: 40, asOf: "2026-12-07" },
];

export const supplierOptions: ProductSupplierOption[] = [
  { sku: "TOY-100", supplierCode: "BETA", unitCost: 4.2, moq: 500, leadTimeDays: 45 },
  { sku: "TOY-300", supplierCode: "GAMMA", unitCost: 19, moq: 50, leadTimeDays: 30 },
  { sku: "TOY-100", supplierCode: "ALPHA", unitCost: 4.5, moq: 100, leadTimeDays: 14 },
  { sku: "TOY-200", supplierCode: "ALPHA", unitCost: 6, moq: 200, leadTimeDays: 21 },
];

export const supplierPoStats: SupplierPoStats[] = [
  {
    code: "GAMMA",
    name: "Gamma Electronics",
    country: "Taiwan",
    paymentTermsDays: 60,
    receivedCount: 0,
    onTimeCount: 0,
    avgDaysLate: 0,
    delaySdDays: 0,
    openCount: 0,
    openLateCount: 0,
  },
  {
    code: "ALPHA",
    name: "Alpha Toys",
    country: "USA",
    paymentTermsDays: 30,
    receivedCount: 12,
    onTimeCount: 11,
    avgDaysLate: 0.5,
    delaySdDays: 1.2,
    openCount: 2,
    openLateCount: 1,
  },
  {
    code: "BETA",
    name: "Beta Manufacturing",
    country: "China",
    paymentTermsDays: 45,
    receivedCount: 8,
    onTimeCount: 5,
    avgDaysLate: 4,
    delaySdDays: 3.5,
    openCount: 1,
    openLateCount: 0,
  },
];

// PO-0003 and PO-0002 share an expected date: the PO number breaks the tie.
export const openPurchaseOrders: OpenPurchaseOrder[] = [
  {
    poNumber: "PO-0003",
    sku: "TOY-100",
    supplierCode: "BETA",
    qty: 500,
    unitCost: 4.2,
    orderedAt: "2026-11-01",
    expectedAt: "2026-12-16",
  },
  {
    poNumber: "PO-0001",
    sku: "TOY-200",
    supplierCode: "ALPHA",
    qty: 200,
    unitCost: 6,
    orderedAt: "2026-11-10",
    expectedAt: "2026-12-01",
  },
  {
    poNumber: "PO-0002",
    sku: "TOY-100",
    supplierCode: "ALPHA",
    qty: 100,
    unitCost: 4.5,
    orderedAt: "2026-12-02",
    expectedAt: "2026-12-16",
  },
];
