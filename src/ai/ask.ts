import type Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import type { AiRules } from "@/config/ai";
import { BUSINESS_RULES } from "@/config/business-rules";
import { PRIORITY_RULES } from "@/domain/priority";
import {
  type AskResult,
  FinalAnswerSchema,
  type ToolCallRecord,
} from "./contracts";
import {
  type ModelClient,
  ModelRefusedError,
  type ModelRequest,
  type ModelResponse,
} from "./model-client";
import { buildSystemPrompt } from "./system-prompt";
import { FINAL_ANSWER_JSON_SCHEMA, toAnthropicTool } from "./tool-schema";
import type { AiTool, ToolServices } from "./tools/types";

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ContentBlock = Anthropic.Beta.Messages.BetaContentBlock;
type ToolUseBlock = Anthropic.Beta.Messages.BetaToolUseBlock;
type ToolResultBlock = Anthropic.Beta.Messages.BetaToolResultBlockParam;

/** Where failures are logged (server side only). Tests pass a spy. */
export type AskLog = Pick<Console, "error" | "warn">;

/** Server-side refusal fallback (Anthropic API): if Claude declines, the API retries on its default fallback model. Other models ignore it. */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Every text a user or the model may see when something goes wrong. Short, generic, no internals. */
export const ASK_MESSAGES = {
  refusal:
    "I can't help with that question. Ask about products, stock, suppliers or purchase orders.",
  incomplete:
    "I couldn't finish working out an answer. Try a narrower question.",
  unclear:
    "I couldn't put together a clear answer. Try rephrasing the question.",
  unknownTool: "Unknown tool.",
  invalidInput: "Invalid parameters.",
  toolFailed: "The data could not be loaded.",
} as const;

type ToolRun = { record: ToolCallRecord; result: ToolResultBlock };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Parameters sent as "" or null count as omitted. Some models (e.g. OpenAI's, whose strict mode
 * makes every field required) fill optional parameters that way; zod then applies the defaults.
 */
function withoutEmptyValues(
  input: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== "" && value !== null),
  );
}

function isToolUse(block: ContentBlock): block is ToolUseBlock {
  return block.type === "tool_use";
}

/** Zod issues as one line the model can act on (paths and rule names only; never data or internals). */
function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
    .join("; ");
}

/**
 * The final structured message. With a server-side fallback, the content before the last
 * `fallback` block belongs to the model that declined, so only the text after it counts.
 */
function finalText(content: ContentBlock[]): string {
  const lastFallback = content.findLastIndex(
    (block) => block.type === "fallback",
  );
  return content
    .slice(lastFallback + 1)
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("");
}

/**
 * "Ask the data": a hand-written tool-use loop (see docs/assumptions.md).
 * Code computes, AI explains: the model only picks read-only tools and explains their results;
 * every tool call is validated with the tool's zod schema, run against the services and recorded
 * for the screen. The question goes only into the first user message, never into the system prompt.
 */
export function createAskService({
  model,
  tools,
  services,
  rules,
  log = console,
}: {
  model: ModelClient;
  tools: readonly AiTool[];
  services: ToolServices;
  rules: AiRules;
  log?: AskLog;
}) {
  const toolsByName = new Map(tools.map((tool) => [tool.name, tool]));
  if (toolsByName.size !== tools.length)
    throw new Error("Tool names must be unique");

  // Built once: the system prompt and tool list are the cached prefix, so they must not change.
  const baseRequest = {
    model: rules.model,
    max_tokens: rules.maxOutputTokens,
    system: buildSystemPrompt({
      business: BUSINESS_RULES,
      ai: rules,
      priorityRules: PRIORITY_RULES,
    }),
    tools: tools.map(toAnthropicTool),
    cache_control: { type: "ephemeral" },
    output_config: {
      effort: rules.effort,
      format: { type: "json_schema", schema: FINAL_ANSWER_JSON_SCHEMA },
    },
    betas: [FALLBACK_BETA],
    fallbacks: "default",
  } satisfies Omit<ModelRequest, "messages">;

  function failed(
    block: ToolUseBlock,
    input: Record<string, unknown>,
    error: string,
    forModel: string,
  ): ToolRun {
    return {
      record: { name: block.name, input, output: null, error },
      result: {
        type: "tool_result",
        tool_use_id: block.id,
        content: forModel,
        is_error: true,
      },
    };
  }

  /** Never rejects: a failure becomes an error result the model can react to. */
  async function runTool(block: ToolUseBlock): Promise<ToolRun> {
    const rawInput = isPlainObject(block.input)
      ? withoutEmptyValues(block.input)
      : {};
    const tool = toolsByName.get(block.name);
    if (!tool) {
      return failed(
        block,
        rawInput,
        ASK_MESSAGES.unknownTool,
        `Unknown tool "${block.name}". Use only the tools provided.`,
      );
    }
    const parsed = tool.input.safeParse(
      isPlainObject(block.input) ? rawInput : block.input,
    );
    if (!parsed.success) {
      return failed(
        block,
        rawInput,
        ASK_MESSAGES.invalidInput,
        `Invalid parameters. ${describeIssues(parsed.error)}`,
      );
    }
    try {
      const output = await tool.run(parsed.data, services);
      return {
        record: { name: tool.name, input: parsed.data, output, error: null },
        result: {
          type: "tool_result",
          tool_use_id: block.id,
          content: JSON.stringify(output),
        },
      };
    } catch (error) {
      log.error(`ask: tool ${tool.name} failed`, error);
      return failed(
        block,
        parsed.data,
        ASK_MESSAGES.toolFailed,
        ASK_MESSAGES.toolFailed,
      );
    }
  }

  return {
    async ask(question: string): Promise<AskResult> {
      const messages: MessageParam[] = [{ role: "user", content: question }];
      const toolCalls: ToolCallRecord[] = [];
      const usage: AskResult["usage"] = {
        model: rules.model,
        modelTurns: 0,
        inputTokens: 0,
        outputTokens: 0,
        cacheReadInputTokens: 0,
      };

      const result = (
        status: AskResult["status"],
        {
          answer,
          items = [],
          reasoning = [],
        }: Pick<AskResult, "answer"> &
          Partial<Pick<AskResult, "items" | "reasoning">>,
      ): AskResult => ({ status, answer, items, reasoning, toolCalls, usage });

      const stop = (why: string, answer: string): AskResult => {
        log.warn(`ask: stopped without an answer (${why})`, {
          modelTurns: usage.modelTurns,
        });
        return result("cannot_answer", { answer });
      };

      const parseFinal = (response: ModelResponse): AskResult => {
        let json: unknown;
        try {
          json = JSON.parse(finalText(response.content));
        } catch {
          return stop("final message is not JSON", ASK_MESSAGES.unclear);
        }
        const final = FinalAnswerSchema.safeParse(json);
        if (!final.success)
          return stop(
            "final message has the wrong shape",
            ASK_MESSAGES.unclear,
          );
        const { answered, ...answer } = final.data;
        return result(answered ? "answered" : "cannot_answer", answer);
      };

      while (usage.modelTurns < rules.maxModelTurns) {
        // A copy: the history keeps growing after the request is sent.
        let response: ModelResponse;
        try {
          response = await model.createMessage({
            ...baseRequest,
            messages: [...messages],
          });
        } catch (error) {
          // A provider's content filter blocked the question: answer it like a refusal, not an error.
          if (error instanceof ModelRefusedError)
            return stop("blocked by the provider", ASK_MESSAGES.refusal);
          throw error;
        }
        usage.modelTurns += 1;
        usage.model = response.model;
        usage.inputTokens += response.usage.input_tokens ?? 0;
        usage.outputTokens += response.usage.output_tokens ?? 0;
        usage.cacheReadInputTokens +=
          response.usage.cache_read_input_tokens ?? 0;

        if (response.stop_reason === "end_turn") return parseFinal(response);

        if (response.stop_reason === "pause_turn") {
          // The server paused a long turn: send it back unchanged and let the model continue.
          messages.push({ role: "assistant", content: response.content });
          continue;
        }

        if (response.stop_reason === "tool_use") {
          const uses = response.content.filter(isToolUse);
          if (uses.length === 0)
            return stop("tool_use without tool calls", ASK_MESSAGES.incomplete);
          // Tools whose results the model could never read are not run.
          if (usage.modelTurns >= rules.maxModelTurns) break;
          // The full content goes back, thinking blocks included, exactly as received.
          messages.push({ role: "assistant", content: response.content });
          const runs = await Promise.all(uses.map(runTool));
          toolCalls.push(...runs.map((run) => run.record));
          // Every result of the turn in one user message, in the order of the calls.
          messages.push({
            role: "user",
            content: runs.map((run) => run.result),
          });
          continue;
        }

        if (response.stop_reason === "refusal")
          return stop("refusal", ASK_MESSAGES.refusal);
        return stop(
          `stop reason ${response.stop_reason ?? "none"}`,
          ASK_MESSAGES.incomplete,
        );
      }

      return stop(
        `turn limit of ${rules.maxModelTurns} reached`,
        ASK_MESSAGES.incomplete,
      );
    },
  };
}

export type AskService = ReturnType<typeof createAskService>;
