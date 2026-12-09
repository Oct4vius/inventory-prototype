import type { z } from "zod";
import type { CatalogService } from "@/services/catalog-service";
import type { PriorityService } from "@/services/priority-service";
import type { ProductService } from "@/services/product-service";
import type { ToolOutput } from "../contracts";

/** The read-only services a tool may call. Tools never touch Supabase directly. */
export type ToolServices = {
  priorities: PriorityService;
  products: ProductService;
  catalog: CatalogService;
};

/**
 * One tool, defined once (DRY): the same name, description and zod schema feed the Claude
 * tool list, the input validation and the execution. Open/closed: add a tool by adding a module
 * to the registry in ./index.ts, never by growing a switch.
 */
export type AiTool<Input extends z.ZodObject = z.ZodObject> = {
  /** snake_case, e.g. "list_priorities". */
  name: string;
  /** Tells the model when to use the tool and what it returns. */
  description: string;
  /** Parameters. Validated before run(); a validation failure goes back to the model as an error. */
  input: Input;
  run(input: z.infer<Input>, services: ToolServices): Promise<ToolOutput>;
};

/** Identity helper that keeps the input type of each tool. */
export function defineTool<Input extends z.ZodObject>(
  tool: AiTool<Input>,
): AiTool<Input> {
  return tool;
}
