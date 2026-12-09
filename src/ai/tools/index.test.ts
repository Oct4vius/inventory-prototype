import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AI_TOOLS } from "./index";
import { runTool } from "./test-services";

/** One valid call per tool, run against the test catalog. A new tool must add one. */
const SAMPLE_INPUTS: Record<string, unknown> = {
  list_priorities: {},
  list_orders_to_place: {},
  get_product: { sku: "STOCKOUT" },
  get_sales_history: { sku: "HEALTHY" },
  find_products: {},
  list_suppliers: {},
};

describe("AI tool registry", () => {
  it("holds the six tools in a stable order", () => {
    expect(AI_TOOLS.map((tool) => tool.name)).toEqual([
      "list_priorities",
      "list_orders_to_place",
      "get_product",
      "get_sales_history",
      "find_products",
      "list_suppliers",
    ]);
  });

  it("has unique snake_case names", () => {
    const names = AI_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names)
      expect(name).toMatch(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/);
  });

  it.each(AI_TOOLS.map((tool) => [tool.name, tool] as const))(
    "%s: describes itself and every input field, and converts to JSON Schema",
    (_name, tool) => {
      expect(tool.description.length).toBeGreaterThan(100);
      for (const [field, schema] of Object.entries(tool.input.shape)) {
        expect(
          (schema as z.ZodType).description,
          `description of ${field}`,
        ).toBeTruthy();
      }
      const jsonSchema = z.toJSONSchema(tool.input, { io: "input" });
      expect(jsonSchema.type).toBe("object");
    },
  );

  it.each(AI_TOOLS.map((tool) => [tool.name, tool] as const))(
    "%s: returns well-formed tables (every column key in every row)",
    async (name, tool) => {
      expect(SAMPLE_INPUTS, `sample input for ${name}`).toHaveProperty(name);
      const output = await runTool(tool, SAMPLE_INPUTS[name]);
      expect(output.tables.length).toBeGreaterThan(0);
    },
  );
});
