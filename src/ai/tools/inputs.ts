import { z } from "zod";
import { AI_RULES } from "@/config/ai";
import { SKU_PATTERN } from "@/domain/sku";

/** Input fields shared by several tools (DRY): the same validation and description everywhere. */

/** How many items a list tool returns: 1 to the row cap. */
export function limitInput(noun: string) {
  return z
    .number()
    .int()
    .min(1)
    .max(AI_RULES.maxToolRows)
    .default(AI_RULES.defaultToolRows)
    .describe(
      `How many ${noun} to return, from 1 to ${AI_RULES.maxToolRows}. Default ${AI_RULES.defaultToolRows}.`,
    );
}

/**
 * A product SKU: letters, digits and dashes (same shape the product page accepts), trimmed and
 * upper-cased so "sku-0001" finds SKU-0001.
 */
export const skuInput = z
  .string()
  .trim()
  .regex(SKU_PATTERN)
  .toUpperCase()
  .describe(
    "The product's SKU, e.g. SKU-0001. Use find_products first when you only know the product's name.",
  );

/** The note for a SKU that matches no product: a plain fact for the model, not an error. */
export function unknownSkuNote(sku: string): string {
  return `No product has the SKU ${sku}. Use find_products to search by name.`;
}
