import { expect } from "vitest";
import type { z } from "zod";
import { AI_RULES } from "@/config/ai";
import { BUSINESS_RULES } from "@/config/business-rules";
import { createCatalogService } from "@/services/catalog-service";
import {
  createPriorityService,
  type PriorityOverview,
} from "@/services/priority-service";
import { createProductService } from "@/services/product-service";
import type { CatalogReaders } from "@/services/product-contexts";
import { testCatalogReaders } from "@/services/test-catalog";
import { type ToolOutput, ToolOutputSchema } from "../contracts";
import type { AiTool, ToolServices } from "./types";

/** Test-only helpers for the tool tests: real services over the in-memory fakes, no network. */

/** The real services over the shared four-product test catalog (or any readers). */
export function testToolServices(
  readers: CatalogReaders = testCatalogReaders(),
): ToolServices {
  const deps = { readers, rules: BUSINESS_RULES };
  return {
    priorities: createPriorityService(deps),
    products: createProductService(deps),
    catalog: createCatalogService(deps),
  };
}

/** Services whose priority overview is fixed, for row-cap tests that need more rows than the catalog has. */
export function withOverview(overview: PriorityOverview): ToolServices {
  return {
    ...testToolServices(),
    priorities: { getOverview: async () => overview },
  };
}

/** Runs a tool as production does: zod validates (and fills defaults) first, then run(). */
export async function runTool<Input extends z.ZodObject>(
  tool: AiTool<Input>,
  rawInput: unknown,
  services: ToolServices = testToolServices(),
): Promise<ToolOutput> {
  const output = await tool.run(tool.input.parse(rawInput), services);
  expectWellFormed(output);
  return output;
}

/**
 * The output contract every tool must meet: valid against the schema, unique snake_case column keys,
 * every column key in every row (and nothing else), finite numbers, at most AI_RULES.maxToolRows rows.
 */
export function expectWellFormed(output: ToolOutput): void {
  ToolOutputSchema.parse(output);
  for (const table of output.tables) {
    const keys = table.columns.map((column) => column.key);
    expect(new Set(keys).size, `duplicate column key in "${table.title}"`).toBe(
      keys.length,
    );
    for (const key of keys)
      expect(key, `column key in "${table.title}"`).toMatch(
        /^[a-z][a-z0-9_]*$/,
      );
    expect(table.rows.length).toBeLessThanOrEqual(AI_RULES.maxToolRows);
    for (const row of table.rows) {
      expect(Object.keys(row).sort(), `row keys in "${table.title}"`).toEqual(
        [...keys].sort(),
      );
      for (const value of Object.values(row)) {
        if (typeof value === "number")
          expect(
            Number.isFinite(value),
            `finite number in "${table.title}"`,
          ).toBe(true);
      }
    }
  }
}

/** One table by title; fails the test when it is missing. */
export function tableByTitle(output: ToolOutput, title: string) {
  const table = output.tables.find((t) => t.title === title);
  expect(table, `table "${title}"`).toBeDefined();
  return table!;
}
