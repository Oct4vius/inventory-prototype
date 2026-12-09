import { z } from "zod";

/** A SKU from the URL: short, letters, digits and dashes only. Anything else is a 404. */
export const SkuParamSchema = z.string().regex(/^[A-Za-z0-9-]{1,32}$/);
