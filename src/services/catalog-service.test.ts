import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { FakeProductReader } from "@/data/fakes/product-reader";
import { FakeSupplierReader } from "@/data/fakes/supplier-reader";
import { type ProductFilter, createCatalogService } from "./catalog-service";
import type { CatalogReaders } from "./product-contexts";
import { createProductService } from "./product-service";
import { AS_OF, testCatalogReaders } from "./test-catalog";

/**
 * The shared four-product test catalog, with varied names, categories and prices (so the ABC
 * classes differ), a fifth product that never sold, and a second supplier with too little history.
 * Revenue (3,650 units × price): STOCKOUT $146,000 (A), EXCESS $36,500 (A), REORDER $18,250 (B),
 * HEALTHY $7,300 (C), DORMANT $0 (C).
 */
function readers(overrides: { empty?: boolean } = {}): CatalogReaders {
  const base = testCatalogReaders(overrides);
  if (overrides.empty) return base;
  return {
    ...base,
    products: new FakeProductReader([
      { sku: "STOCKOUT", name: "Chef knife", category: "Kitchen", unitCost: 4, unitPrice: 40 },
      { sku: "EXCESS", name: "Garden hose", category: "Garden", unitCost: 4, unitPrice: 10 },
      { sku: "REORDER", name: "Kitchen towel", category: "Kitchen", unitCost: 4, unitPrice: 5 },
      { sku: "HEALTHY", name: "Bath mat", category: "Bath", unitCost: 1, unitPrice: 2 },
      { sku: "DORMANT", name: "Dormant lamp", category: "Bath", unitCost: 4, unitPrice: 20 },
    ]),
    suppliers: new FakeSupplierReader(
      [
        ...["EXCESS", "HEALTHY", "REORDER", "STOCKOUT"].map((sku) => ({
          sku,
          supplierCode: "S1",
          unitCost: 4,
          moq: 100,
          leadTimeDays: 20,
        })),
        { sku: "STOCKOUT", supplierCode: "S2", unitCost: 3, moq: 50, leadTimeDays: 30 },
        { sku: "EXCESS", supplierCode: "S2", unitCost: 3, moq: 50, leadTimeDays: 30 },
      ],
      [
        {
          code: "S2",
          name: "S2 Supplier",
          country: "CN",
          paymentTermsDays: 60,
          receivedCount: 2,
          onTimeCount: 0,
          avgDaysLate: 9,
          delaySdDays: 4,
          openCount: 0,
          openLateCount: 0,
        },
        {
          code: "S1",
          name: "S1 Supplier",
          country: "US",
          paymentTermsDays: 30,
          receivedCount: 20,
          onTimeCount: 18,
          avgDaysLate: 0,
          delaySdDays: 2,
          openCount: 1,
          openLateCount: 1,
        },
      ],
    ),
  };
}

const deps = (overrides: { empty?: boolean } = {}) => ({ readers: readers(overrides), rules: BUSINESS_RULES });
const service = () => createCatalogService(deps());
const ALL: ProductFilter = { sortBy: "revenue", limit: 50 };
const skus = (list: { products: { sku: string }[] } | null) => list?.products.map((p) => p.sku);

describe("CatalogService.listProducts", () => {
  it("returns every product with its figures and the data date", async () => {
    const list = await service().listProducts(ALL);
    expect(list?.asOf).toBe(AS_OF);
    expect(list?.matched).toBe(5);
    expect(list?.products.find((p) => p.sku === "EXCESS")).toEqual({
      sku: "EXCESS",
      name: "Garden hose",
      category: "Garden",
      abcClass: "A",
      onHand: 2000,
      daysOfCover: expect.closeTo(200),
      dailyUnits: expect.closeTo(10),
      units365d: 3650,
      revenue365dUsd: 36_500,
      needsReorder: false,
    });
  });

  it("agrees with the product page on every product (one computation, not two)", async () => {
    const list = (await service().listProducts(ALL))!;
    const products = createProductService(deps());
    for (const summary of list.products) {
      const detail = (await products.getDetail(summary.sku))!;
      expect(summary.abcClass).toBe(detail.abcClass);
      expect(summary.onHand).toBe(detail.onHand);
      expect(summary.daysOfCover).toBe(detail.daysOfCover);
      expect(summary.dailyUnits).toBe(detail.demand.dailyUnits);
      expect(summary.units365d).toBe(detail.demandStats?.units365d ?? 0);
      expect(summary.needsReorder).toBe(detail.recommendation.needsReorder);
    }
  });

  it("classifies ABC over the whole catalog, so a filter never changes a class", async () => {
    const list = await service().listProducts(ALL);
    expect(Object.fromEntries(list!.products.map((p) => [p.sku, p.abcClass]))).toEqual({
      STOCKOUT: "A",
      EXCESS: "A",
      REORDER: "B",
      HEALTHY: "C",
      DORMANT: "C",
    });
    const bath = await service().listProducts({ ...ALL, category: "Bath" });
    expect(bath?.products.map((p) => p.abcClass)).toEqual(["C", "C"]);
  });

  it("flags the products at or below their reorder point", async () => {
    const list = await service().listProducts(ALL);
    expect(list?.products.filter((p) => p.needsReorder).map((p) => p.sku)).toEqual(["STOCKOUT", "REORDER"]);
  });

  it("gives a product that never sold no cover, no units and no revenue", async () => {
    const list = await service().listProducts({ ...ALL, query: "dormant" });
    expect(list?.products).toEqual([
      expect.objectContaining({ sku: "DORMANT", onHand: 0, daysOfCover: null, dailyUnits: 0, units365d: 0, revenue365dUsd: 0, needsReorder: false }),
    ]);
  });

  it("matches the query on the SKU or the name, case-insensitive", async () => {
    expect(skus(await service().listProducts({ ...ALL, query: "stock" }))).toEqual(["STOCKOUT"]);
    expect(skus(await service().listProducts({ ...ALL, query: "KITCHEN" }))).toEqual(["REORDER"]);
    expect(skus(await service().listProducts({ ...ALL, query: "  hose " }))).toEqual(["EXCESS"]);
  });

  it("filters by exact category, case-insensitive", async () => {
    expect(skus(await service().listProducts({ ...ALL, category: "kitchen" }))).toEqual(["STOCKOUT", "REORDER"]);
    expect(skus(await service().listProducts({ ...ALL, category: "Kitch" }))).toEqual([]);
  });

  it("filters by ABC class and combines filters", async () => {
    expect(skus(await service().listProducts({ ...ALL, abcClass: "C" }))).toEqual(["HEALTHY", "DORMANT"]);
    expect(skus(await service().listProducts({ ...ALL, abcClass: "A", category: "Kitchen" }))).toEqual([
      "STOCKOUT",
    ]);
  });

  it("sorts by revenue, highest first", async () => {
    expect(skus(await service().listProducts(ALL))).toEqual(["STOCKOUT", "EXCESS", "REORDER", "HEALTHY", "DORMANT"]);
  });

  it("sorts by days of cover, lowest first, with no demand last", async () => {
    expect(skus(await service().listProducts({ ...ALL, sortBy: "daysOfCover" }))).toEqual([
      "STOCKOUT",
      "REORDER",
      "HEALTHY",
      "EXCESS",
      "DORMANT",
    ]);
  });

  it("sorts by units on hand, highest first", async () => {
    expect(skus(await service().listProducts({ ...ALL, sortBy: "onHand" }))).toEqual([
      "EXCESS",
      "HEALTHY",
      "REORDER",
      "STOCKOUT",
      "DORMANT",
    ]);
  });

  it("caps the list at the limit but counts every match", async () => {
    const list = await service().listProducts({ ...ALL, limit: 2 });
    expect(list?.matched).toBe(5);
    expect(skus(list)).toEqual(["STOCKOUT", "EXCESS"]);
  });

  it("returns an empty list when nothing matches", async () => {
    const list = await service().listProducts({ ...ALL, query: "zzz" });
    expect(list).toEqual({ asOf: AS_OF, matched: 0, products: [] });
  });

  it("returns null when there is no data", async () => {
    expect(await createCatalogService(deps({ empty: true })).listProducts(ALL)).toBeNull();
  });
});

describe("CatalogService.listCategories", () => {
  it("lists each category once, sorted", async () => {
    expect(await service().listCategories()).toEqual(["Bath", "Garden", "Kitchen"]);
  });

  it("is empty when there are no products", async () => {
    expect(await createCatalogService(deps({ empty: true })).listCategories()).toEqual([]);
  });
});

describe("CatalogService.listSuppliers", () => {
  it("summarizes each supplier, ordered by code", async () => {
    expect(await service().listSuppliers()).toEqual([
      {
        code: "S1",
        name: "S1 Supplier",
        country: "US",
        paymentTermsDays: 30,
        onTimeRate: 0.9,
        avgDaysLate: 0,
        receivedPOs: 20,
        openPOs: 1,
        openLatePOs: 1,
        usesDefaultReliability: false,
        productCount: 4,
      },
      {
        code: "S2",
        name: "S2 Supplier",
        country: "CN",
        paymentTermsDays: 60,
        // Two received POs is too little history: the configured defaults, as the recommendation uses.
        onTimeRate: BUSINESS_RULES.supplierHistory.defaultOnTimeRate,
        avgDaysLate: 0,
        receivedPOs: 2,
        openPOs: 0,
        openLatePOs: 0,
        usesDefaultReliability: true,
        productCount: 2,
      },
    ]);
  });

  it("counts no products for a supplier with no quotes", async () => {
    const suppliers = await createCatalogService(deps({ empty: true })).listSuppliers();
    expect(suppliers).toEqual([expect.objectContaining({ code: "S1", productCount: 0 })]);
  });
});
