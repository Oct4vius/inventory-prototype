import { describe, expect, it } from "vitest";
import { BUSINESS_RULES } from "@/config/business-rules";
import { FakeSupplierReader } from "@/data/fakes/supplier-reader";
import { testCatalogReaders } from "@/services/test-catalog";
import { listSuppliersTool as tool } from "./list-suppliers";
import { runTool, testToolServices } from "./test-services";

describe("list_suppliers", () => {
  it("returns every supplier from the catalog service", async () => {
    const suppliers = await testToolServices().catalog.listSuppliers();
    const output = await runTool(tool, {});
    expect(output.tables[0].rows).toEqual(
      suppliers.map((s) => ({
        code: s.code,
        name: s.name,
        country: s.country,
        payment_terms_days: s.paymentTermsDays,
        on_time_rate: s.onTimeRate,
        avg_days_late: s.avgDaysLate,
        received_pos: s.receivedPOs,
        open_pos: s.openPOs,
        open_late_pos: s.openLatePOs,
        uses_default_reliability: "No",
        product_count: s.productCount,
      })),
    );
    expect(output.tables[0].rows[0]).toMatchObject({
      code: "S1",
      on_time_rate: 0.9,
      product_count: 4,
    });
    expect(output.note).toContain(
      `fewer than ${BUSINESS_RULES.supplierHistory.minReceivedPOs} received POs`,
    );
  });

  it("flags a supplier with too little history", async () => {
    const readers = testCatalogReaders();
    const [s1] = await readers.suppliers.listPoStats();
    const services = testToolServices({
      ...readers,
      suppliers: new FakeSupplierReader(await readers.suppliers.listOptions(), [
        { ...s1, receivedCount: 1, onTimeCount: 0 },
      ]),
    });
    const [row] = (await runTool(tool, {}, services)).tables[0].rows;
    expect(row).toMatchObject({
      uses_default_reliability: "Yes",
      on_time_rate: BUSINESS_RULES.supplierHistory.defaultOnTimeRate,
      received_pos: 1,
    });
  });

  it("says so when there are no suppliers", async () => {
    const readers = testCatalogReaders();
    const output = await runTool(
      tool,
      {},
      testToolServices({
        ...readers,
        suppliers: new FakeSupplierReader([], []),
      }),
    );
    expect(output.tables[0].rows).toEqual([]);
    expect(output.note).toBe("There are no suppliers on file.");
  });
});
