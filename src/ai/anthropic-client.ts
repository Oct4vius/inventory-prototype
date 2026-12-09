import Anthropic from "@anthropic-ai/sdk";
import type { ModelClient, ModelRequest, ModelResponse } from "./model-client";

/**
 * The real ModelClient: the only file that loads the Anthropic SDK at runtime.
 * The connection (key, endpoint, model id) is passed in by the caller (the composition root, or
 * the eval script), never read here. It talks to the Anthropic API or to Vercel AI Gateway, which
 * serves the same Messages API; the endpoint's model id replaces the request's.
 * API errors (Anthropic.APIError and subclasses) propagate unchanged; the route logs them and
 * returns a generic 500. The SDK already retries rate-limit and overload errors.
 */
export class AnthropicModelClient implements ModelClient {
  private readonly client: Anthropic;
  private readonly model: string;

  constructor({ apiKey, baseURL, model }: { apiKey: string; baseURL?: string; model: string }) {
    this.client = new Anthropic({ apiKey, baseURL });
    this.model = model;
  }

  createMessage(request: ModelRequest): Promise<ModelResponse> {
    return this.client.beta.messages.create({ ...request, model: this.model });
  }
}
