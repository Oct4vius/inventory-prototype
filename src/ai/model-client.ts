import type Anthropic from "@anthropic-ai/sdk";

/**
 * Port to the model (dependency inversion). The orchestration depends on this interface;
 * the Anthropic implementation is wired at the composition root, and tests use a scripted fake,
 * so the tool loop is tested without network or cost. Types are the SDK's own.
 */
export type ModelRequest = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
export type ModelResponse = Anthropic.Beta.Messages.BetaMessage;

export interface ModelClient {
  /** Rejects with ModelRefusedError when the provider blocks the request; any other error is a failure. */
  createMessage(request: ModelRequest): Promise<ModelResponse>;
}

/**
 * The provider refused the request before the model answered (e.g. a content filter flagged a
 * jailbreak attempt). Not a failure of the app: the question gets the same answer as a refusal.
 */
export class ModelRefusedError extends Error {
  constructor() {
    super("The model provider refused the request.");
    this.name = "ModelRefusedError";
  }
}
