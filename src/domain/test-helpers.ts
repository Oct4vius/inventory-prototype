import type { DemandEstimate, ProductContext, SupplierReliability } from "./contracts";
import type { OpenPurchaseOrder, Product, ProductSupplierOption } from "./model";

/**
 * Small builders for domain tests: sensible defaults, override only what the test is about.
 * Default product: sells 10 units/day at $10 (cost $4), 1,000 on hand (100 days of cover),
 * one supplier option (Acme, 20-day lead time, MOQ 100), no open POs, no supplier history.
 */

export const AS_OF = "2026-12-08";

export const SUPPLIER_NAMES: Record<string, string> = {
  ACME: "Acme Corp",
  BETA: "Beta Ltd",
};

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return { sku: "SKU-1", name: "Widget", category: "Home", unitCost: 4, unitPrice: 10, ...overrides };
}

export function makeOption(overrides: Partial<ProductSupplierOption> = {}): ProductSupplierOption {
  return { sku: "SKU-1", supplierCode: "ACME", unitCost: 4, moq: 100, leadTimeDays: 20, ...overrides };
}

export function makePO(overrides: Partial<OpenPurchaseOrder> = {}): OpenPurchaseOrder {
  return {
    poNumber: "PO-1",
    sku: "SKU-1",
    supplierCode: "ACME",
    qty: 500,
    unitCost: 4,
    orderedAt: "2026-11-01",
    expectedAt: "2026-12-20",
    ...overrides,
  };
}

export function makeReliability(overrides: Partial<SupplierReliability> = {}): SupplierReliability {
  return {
    supplierCode: "ACME",
    onTimeRate: 0.9,
    avgDaysLate: 0,
    leadTimeSdDays: 2,
    basedOnPOs: 20,
    isDefault: false,
    ...overrides,
  };
}

type ContextOverrides = Partial<Omit<ProductContext, "demand" | "position">> & {
  demand?: Partial<DemandEstimate>;
  onHand?: number;
};

export function makeContext(overrides: ContextOverrides = {}): ProductContext {
  const { demand, onHand = 1000, ...rest } = overrides;
  return {
    asOf: AS_OF,
    product: makeProduct(),
    demand: {
      dailyUnits: 10,
      dailySd: 0,
      trendFactor: 1,
      historyDays: 400,
      isNewProduct: false,
      ...demand,
    },
    position: { sku: "SKU-1", onHand, asOf: AS_OF },
    openPOs: [],
    options: [makeOption()],
    reliability: {},
    supplierNames: SUPPLIER_NAMES,
    ...rest,
  };
}
