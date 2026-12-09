import Anthropic from "@anthropic-ai/sdk";
import type { ModelClient, ModelRequest, ModelResponse } from "./model-client";

/**
 * The real ModelClient: the only file that loads the Anthropic SDK at runtime.
 * The key is passed in by the caller (the composition root, or the eval script), never read here.
 * API errors (Anthropic.APIError and subclasses) propagate unchanged; the route logs them and
 * returns a generic 500. The SDK already retries rate-limit and overload errors.
 */
export class AnthropicModelClient implements ModelClient {
  private readonly client: Anthropic;

  constructor({ apiKey }: { apiKey: string }) {
    this.client = new Anthropic({ apiKey });
  }

  createMessage(request: ModelRequest): Promise<ModelResponse> {
    return this.client.beta.messages.create(request);
  }
}
