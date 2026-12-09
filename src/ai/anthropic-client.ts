import Anthropic from "@anthropic-ai/sdk";
import { type ModelClient, ModelRefusedError, type ModelRequest, type ModelResponse } from "./model-client";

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

  async createMessage(request: ModelRequest): Promise<ModelResponse> {
    try {
      return await this.client.beta.messages.create({ ...request, model: this.model });
    } catch (error) {
      if (isContentFilterRejection(error)) throw new ModelRefusedError();
      throw error;
    }
  }
}

/**
 * A 400 from a provider's content filter (seen through the gateway, e.g. Azure OpenAI flagging a
 * prompt-injection question). Matched on the message, the only signal the gateway passes on.
 */
export function isContentFilterRejection(error: unknown): boolean {
  return (
    error instanceof Anthropic.BadRequestError &&
    /content (management|filter)|content_filter|response was filtered/i.test(error.message)
  );
}
