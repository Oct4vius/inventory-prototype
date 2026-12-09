import type Anthropic from "@anthropic-ai/sdk";

/**
 * Port to the model (dependency inversion). The orchestration depends on this interface;
 * the Anthropic implementation is wired at the composition root, and tests use a scripted fake,
 * so the tool loop is tested without network or cost. Types are the SDK's own.
 */
export type ModelRequest = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
export type ModelResponse = Anthropic.Beta.Messages.BetaMessage;

export interface ModelClient {
  createMessage(request: ModelRequest): Promise<ModelResponse>;
}
