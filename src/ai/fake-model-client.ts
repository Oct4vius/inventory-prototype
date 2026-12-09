import type Anthropic from "@anthropic-ai/sdk";
import type { FinalAnswer } from "./contracts";
import type { ModelClient, ModelRequest, ModelResponse } from "./model-client";

type ContentBlock = Anthropic.Beta.Messages.BetaContentBlock;
type StopReason = Anthropic.Beta.Messages.BetaStopReason;

/**
 * Scripted ModelClient for tests: returns the queued responses in order and records every
 * request (a deep copy, so later turns cannot change what an earlier request looked like).
 * No network, no cost.
 */
export class FakeModelClient implements ModelClient {
  readonly requests: ModelRequest[] = [];
  private readonly queue: ModelResponse[];

  constructor(responses: ModelResponse[]) {
    this.queue = [...responses];
  }

  async createMessage(request: ModelRequest): Promise<ModelResponse> {
    this.requests.push(structuredClone(request));
    const next = this.queue.shift();
    if (!next) throw new Error("FakeModelClient: no scripted response left");
    return next;
  }
}

let nextId = 0;

/** A complete BetaMessage with the given content; every other field is filled with a neutral value. */
export function fakeResponse({
  content,
  stopReason,
  usage = {},
  model = "claude-sonnet-5-5",
}: {
  content: ContentBlock[];
  stopReason: StopReason | null;
  usage?: { input?: number; output?: number; cacheRead?: number | null };
  model?: string;
}): ModelResponse {
  return {
    id: `msg_fake_${++nextId}`,
    type: "message",
    role: "assistant",
    model,
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    stop_details: null,
    container: null,
    context_management: null,
    diagnostics: null,
    usage: {
      input_tokens: usage.input ?? 0,
      output_tokens: usage.output ?? 0,
      cache_read_input_tokens: usage.cacheRead === undefined ? 0 : usage.cacheRead,
      cache_creation_input_tokens: null,
      cache_creation: null,
      fallback_credit: null,
      inference_geo: null,
      iterations: null,
      output_tokens_details: null,
      server_tool_use: null,
      service_tier: null,
      speed: null,
    },
  };
}

export function textBlock(text: string): ContentBlock {
  return { type: "text", text, citations: null };
}

export function thinkingBlock(thinking: string): ContentBlock {
  return { type: "thinking", thinking, signature: `sig_${thinking.length}` };
}

export function toolUseBlock(id: string, name: string, input: unknown): ContentBlock {
  return { type: "tool_use", id, name, input };
}

/** A final message in the structured-output format. */
export function finalAnswerBlock(answer: FinalAnswer): ContentBlock {
  return textBlock(JSON.stringify(answer));
}
