import { describe, expect, it } from "vitest";
import { z } from "zod";
import { FINAL_ANSWER_JSON_SCHEMA, toAnthropicTool, toStrictJsonSchema } from "./tool-schema";
import { AI_TOOLS } from "./tools";
import { defineTool } from "./tools/types";

const UNSUPPORTED = [
  "$schema",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minLength",
  "maxLength",
  "maxItems",
  "pattern",
  "oneOf",
  "propertyNames",
];

/** Every schema object in the tree, with its path. */
function walk(node: unknown, path = "$"): { path: string; node: Record<string, unknown> }[] {
  if (typeof node !== "object" || node === null) return [];
  if (Array.isArray(node)) return node.flatMap((item, i) => walk(item, `${path}[${i}]`));
  const record = node as Record<string, unknown>;
  return [{ path, node: record }, ...Object.entries(record).flatMap(([key, value]) => walk(value, `${path}.${key}`))];
}

/** Schema objects only (skips the `properties` maps themselves). */
function schemaNodes(schema: unknown) {
  return walk(schema).filter(({ path }) => !path.endsWith(".properties"));
}

function expectStrict(schema: unknown) {
  for (const { path, node } of schemaNodes(schema)) {
    for (const key of UNSUPPORTED) expect(node, `${path} has ${key}`).not.toHaveProperty(key);
    if (node.type === "object") {
      expect(node.additionalProperties, `${path}.additionalProperties`).toBe(false);
      expect(Array.isArray(node.required), `${path}.required`).toBe(true);
    }
    if (typeof node.minItems === "number") expect(node.minItems).toBeLessThanOrEqual(1);
  }
}

const Row = z.object({ sku: z.string().min(1).max(20), qty: z.number().int().positive() });
const sample = z.object({
  limit: z.number().int().min(1).max(50).default(10).describe("How many rows"),
  query: z.string().trim().max(80).optional(),
  abc: z.enum(["A", "B", "C"]).nullable(),
  rows: z.array(Row).min(2).max(5),
  again: Row.optional(),
  date: z.iso.date(),
});

describe("toStrictJsonSchema", () => {
  const schema = toStrictJsonSchema(sample);
  const properties = schema.properties as Record<string, Record<string, unknown>>;

  it("closes every object and removes unsupported keywords, nested ones included", () => {
    expectStrict(schema);
    const nested = (properties.rows.items as Record<string, unknown>).properties as Record<string, unknown>;
    expect(nested).toHaveProperty("sku");
  });

  it("keeps optional and defaulted fields out of required", () => {
    expect(schema.required).toEqual(["abc", "rows", "date"]);
  });

  it("restates the removed constraints in the description, without zod's integer bounds", () => {
    expect(properties.limit.description).toBe('How many rows (minimum: 1, maximum: 50)');
    expect(properties.limit.default).toBe(10);
    expect(properties.rows.description).toBe("(minItems: 2, maxItems: 5)");
    const qty = ((properties.rows.items as Record<string, unknown>).properties as Record<string, Record<string, unknown>>)
      .qty;
    expect(qty.description).toBe("(exclusiveMinimum: 0)");
  });

  it("keeps supported string formats", () => {
    expect(properties.date.format).toBe("date");
  });

  it("rejects records, which strict mode cannot express", () => {
    expect(() => toStrictJsonSchema(z.object({ byKey: z.record(z.string(), z.number()) }))).toThrow(/byKey/);
  });
});

describe("toAnthropicTool", () => {
  it("maps a registry entry to a strict tool", () => {
    const tool = defineTool({
      name: "list_things",
      description: "Lists things.",
      input: z.object({ limit: z.number().int().min(1).max(50).default(10) }),
      run: async () => ({ tables: [] }),
    });
    const result = toAnthropicTool(tool);
    expect(result).toMatchObject({ name: "list_things", description: "Lists things.", strict: true });
    expect(result.input_schema).toMatchObject({ type: "object", additionalProperties: false, required: [] });
    expectStrict(result.input_schema);
  });

  // Vacuous until the tools land; then it checks every real tool schema.
  it("gives every registered tool a strict-compatible schema", () => {
    for (const tool of AI_TOOLS) expectStrict(toAnthropicTool(tool).input_schema);
  });
});

describe("FINAL_ANSWER_JSON_SCHEMA", () => {
  it("is strict and requires every field", () => {
    expectStrict(FINAL_ANSWER_JSON_SCHEMA);
    expect(FINAL_ANSWER_JSON_SCHEMA.required).toEqual(["answered", "answer", "items", "reasoning"]);
  });
});
