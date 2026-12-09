import { z } from "zod";
import { SKU_PATTERN } from "@/domain/sku";

/** A SKU from the URL: short, letters, digits and dashes only. Anything else is a 404. */
export const SkuParamSchema = z.string().regex(SKU_PATTERN);
