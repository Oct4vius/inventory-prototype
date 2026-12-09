import { findProductsTool } from "./find-products";
import { getProductTool } from "./get-product";
import { getSalesHistoryTool } from "./get-sales-history";
import { listOrdersToPlaceTool } from "./list-orders-to-place";
import { listPrioritiesTool } from "./list-priorities";
import { listSuppliersTool } from "./list-suppliers";
import type { AiTool } from "./types";

/**
 * The tool registry: the only list of tools Claude can call. Order is stable (it is part of the
 * cached prompt prefix). Open/closed: a new tool is a new module appended here.
 * Every tool is read-only and goes through the services, never SQL.
 */
export const AI_TOOLS: readonly AiTool[] = [
  listPrioritiesTool,
  listOrdersToPlaceTool,
  getProductTool,
  getSalesHistoryTool,
  findProductsTool,
  listSuppliersTool,
];

export type { AiTool, ToolServices } from "./types";
