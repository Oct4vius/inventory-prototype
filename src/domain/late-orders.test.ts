import { describe, expect, it } from "vitest";
import { latePurchaseOrders } from "./late-orders";
import { AS_OF, makePO } from "./test-helpers";

describe("latePurchaseOrders", () => {
  it("keeps only open POs expected before as_of, most late first", () => {
    const pos = [
      makePO({ poNumber: "PO-A", expectedAt: "2026-12-05" }), // 3 days late
      makePO({ poNumber: "PO-B", expectedAt: "2026-12-20" }), // not due yet
      makePO({ poNumber: "PO-C", expectedAt: "2026-11-29" }), // 9 days late
    ];
    const late = latePurchaseOrders(pos, AS_OF);
    expect(late.map((po) => [po.poNumber, po.daysLate])).toEqual([
      ["PO-C", 9],
      ["PO-A", 3],
    ]);
  });

  it("does not count a PO due today as late", () => {
    expect(latePurchaseOrders([makePO({ expectedAt: AS_OF })], AS_OF)).toEqual([]);
  });

  it("breaks ties by PO number", () => {
    const pos = [
      makePO({ poNumber: "PO-2", expectedAt: "2026-12-01" }),
      makePO({ poNumber: "PO-1", expectedAt: "2026-12-01" }),
    ];
    expect(latePurchaseOrders(pos, AS_OF).map((po) => po.poNumber)).toEqual(["PO-1", "PO-2"]);
  });

  it("returns an empty list with no open POs", () => {
    expect(latePurchaseOrders([], AS_OF)).toEqual([]);
  });
});
