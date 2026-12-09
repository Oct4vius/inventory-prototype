import type { AiTool } from "./types";

/**
 * The tool registry: the only list of tools Claude can call. Order is stable (it is part of the
 * cached prompt prefix). CONTRACT (wave 3): filled by agent A, one module per tool.
 */
export const AI_TOOLS: readonly AiTool[] = [];

export type { AiTool, ToolServices } from "./types";
