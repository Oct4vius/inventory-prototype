import { describe, expect, it } from "vitest";
import { ColumnFormatSchema } from "@/ai/contracts";
import { STOCKOUT_RESULT } from "./fixtures";
import { COLUMN_ALIGN, paramChips, paramLabel, paramValue, productHrefFor, rowCountLabel, toolLabel } from "./presentation";

describe("toolLabel", () => {
  it("turns a snake_case tool name into a short sentence", () => {
    expect(toolLabel("list_priorities")).toBe("List priorities");
    expect(toolLabel("get_product_detail")).toBe("Get product detail");
  });
  it("handles camelCase and a single word", () => {
    expect(toolLabel("listLateSuppliers")).toBe("List late suppliers");
    expect(toolLabel("search")).toBe("Search");
  });
});

describe("parameters", () => {
  it("labels keys in plain words", () => {
    expect(paramLabel("supplier_code")).toBe("supplier code");
    expect(paramLabel("maxDays")).toBe("max days");
  });

  it("prints values of every JSON type", () => {
    expect(paramValue("stock-out-risk")).toBe("stock-out-risk");
    expect(paramValue(5)).toBe("5");
    expect(paramValue(0.1 + 0.2)).toBe("0.3");
    expect(paramValue(true)).toBe("yes");
    expect(paramValue(["Kitchen", "Garden"])).toBe("Kitchen, Garden");
    expect(paramValue(null)).toBe("—");
    expect(paramValue({ from: "2026-01-01" })).toBe('{"from":"2026-01-01"}');
  });

  it("keeps the order the tool received them in", () => {
    expect(paramChips(STOCKOUT_RESULT.toolCalls[0].input)).toEqual([
      { key: "reason", label: "reason", value: "stock-out-risk" },
      { key: "limit", label: "limit", value: "5" },
    ]);
  });

  it("returns no chips for a tool without parameters", () => {
    expect(paramChips({})).toEqual([]);
  });
});

describe("COLUMN_ALIGN", () => {
  it("has an alignment for every column format, text left and figures right", () => {
    for (const format of ColumnFormatSchema.options) {
      expect(COLUMN_ALIGN[format]).toBe(format === "text" ? "left" : "right");
    }
  });
});

describe("productHrefFor", () => {
  it("links a row with a SKU to the product page", () => {
    expect(productHrefFor({ sku: "SKU-0012", name: "Insulated Steel Tumbler 20oz" })).toBe("/products/SKU-0012");
  });
  it("does not link rows without a usable SKU", () => {
    expect(productHrefFor({ supplier: "Pacific Drinkware Co." })).toBeUndefined();
    expect(productHrefFor({ sku: null })).toBeUndefined();
    expect(productHrefFor({ sku: 12 })).toBeUndefined();
  });
});

describe("rowCountLabel", () => {
  it("pluralises", () => {
    expect(rowCountLabel(1)).toBe("1 row");
    expect(rowCountLabel(1200)).toBe("1,200 rows");
  });
});
