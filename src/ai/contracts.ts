import { z } from "zod";
import { AI_RULES } from "@/config/ai";

/**
 * Contracts of "Ask the data", shared by the tools, the orchestration, the API route and the UI.
 * Core rule: every figure the user sees comes from a tool (SQL + tested TypeScript); the model
 * only picks tools and explains what they returned.
 */

/**
 * How the UI formats a column. Each maps to one helper in @/lib/format.
 * - cover: days of cover (null = no demand, 999+ when huge), like the rest of the app.
 * - days: a plain count of days (lead time, days late, payment terms); null = "—".
 */
export const ColumnFormatSchema = z.enum(["text", "usd", "units", "cover", "days", "date", "percent", "decimal"]);
export type ColumnFormat = z.infer<typeof ColumnFormatSchema>;

export const CellSchema = z.union([z.string(), z.number(), z.null()]);
export type Cell = z.infer<typeof CellSchema>;

/** One table of tool data: raw values plus how to format each column. */
export const DataTableSchema = z.object({
  title: z.string(),
  columns: z.array(z.object({ key: z.string(), label: z.string(), format: ColumnFormatSchema })),
  /** Each row has a value for every column key. Numbers stay raw (e.g. 937766.4, 0.35). */
  rows: z.array(z.record(z.string(), CellSchema)),
});
export type DataTable = z.infer<typeof DataTableSchema>;

/** What a tool returns: the same tables go to the model (as JSON) and to the UI. */
export const ToolOutputSchema = z.object({
  tables: z.array(DataTableSchema),
  /** Optional plain fact for the model, e.g. "No product matches 'lamp' in Garden". */
  note: z.string().optional(),
});
export type ToolOutput = z.infer<typeof ToolOutputSchema>;

/** One tool call as it happened, shown under the answer. */
export const ToolCallRecordSchema = z.object({
  name: z.string(),
  /** The validated parameters the tool ran with. */
  input: z.record(z.string(), z.unknown()),
  /** null when the call failed (bad parameters or a data error). */
  output: ToolOutputSchema.nullable(),
  /** Generic, user-safe message; never a stack trace. */
  error: z.string().nullable(),
});
export type ToolCallRecord = z.infer<typeof ToolCallRecordSchema>;

/**
 * The model's final message, enforced with structured outputs (output_config.format).
 * `answered: false` is how the model says the tools cannot answer the question.
 */
export const FinalAnswerSchema = z.object({
  answered: z.boolean(),
  /** One or two sentences, for the ops lead. */
  answer: z.string(),
  /** When the answer is a list (products, orders, suppliers): one entry per item, most important first. Else empty. */
  items: z.array(z.string()),
  /** The steps the model took: which data it looked at and how it reached the answer. */
  reasoning: z.array(z.string()),
});
export type FinalAnswer = z.infer<typeof FinalAnswerSchema>;

/** Response of POST /api/ask. */
export const AskResultSchema = z.object({
  /** cannot_answer: the tools do not cover the question, or the model stopped (refusal, turn limit). */
  status: z.enum(["answered", "cannot_answer"]),
  answer: z.string(),
  /** Shown as a numbered list under the answer; empty when the answer is not a list. */
  items: z.array(z.string()),
  reasoning: z.array(z.string()),
  toolCalls: z.array(ToolCallRecordSchema),
  /** For cost tracking (evals, logs). */
  usage: z.object({
    model: z.string(),
    modelTurns: z.number().int(),
    inputTokens: z.number().int(),
    outputTokens: z.number().int(),
    cacheReadInputTokens: z.number().int(),
  }),
});
export type AskResult = z.infer<typeof AskResultSchema>;

/** Body of POST /api/ask. The question is data: it never changes the system prompt. */
export const AskRequestSchema = z.object({
  question: z.string().trim().min(1).max(AI_RULES.question.maxLength),
});
export type AskRequest = z.infer<typeof AskRequestSchema>;

/** Error body of POST /api/ask: a code the UI can branch on and a generic message. */
export const AskErrorSchema = z.object({
  code: z.enum(["invalid_request", "unauthorized", "rate_limited", "failed"]),
  message: z.string(),
  /** Only with rate_limited. */
  retryAfterSeconds: z.number().int().optional(),
});
export type AskError = z.infer<typeof AskErrorSchema>;
