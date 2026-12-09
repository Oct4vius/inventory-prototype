import { z } from "zod";
import { AI_RULES } from "@/config/ai";

/**
 * Where "Ask the data" sends its model calls, read from the environment. Pure (the env is passed
 * in) and not server-only, so the eval script shares it; the app reads it through server-env.ts.
 *
 * - AI_GATEWAY_API_KEY set: Vercel AI Gateway with AI_RULES.model (Anthropic Messages API, billed through Vercel).
 * - otherwise ANTHROPIC_API_KEY: the Anthropic API directly, with AI_RULES.anthropicModel.
 */
export type ModelConnection = {
  apiKey: string;
  /** Unset = the SDK's default (api.anthropic.com). */
  baseURL?: string;
  /** The model id this endpoint expects. */
  model: string;
};

const ModelEnvSchema = z.object({
  AI_GATEWAY_API_KEY: z.string().trim().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().trim().startsWith("sk-ant-").optional(),
});

export function modelConnection(env: Record<string, string | undefined>): ModelConnection {
  const parsed = ModelEnvSchema.safeParse({
    // Empty strings count as unset.
    AI_GATEWAY_API_KEY: env.AI_GATEWAY_API_KEY || undefined,
    ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY || undefined,
  });
  // Never echo the values: only say which variable is wrong.
  if (!parsed.success) throw new Error("ANTHROPIC_API_KEY is malformed (it should start with sk-ant-).");
  const { AI_GATEWAY_API_KEY, ANTHROPIC_API_KEY } = parsed.data;

  if (AI_GATEWAY_API_KEY) {
    return { apiKey: AI_GATEWAY_API_KEY, baseURL: AI_RULES.gatewayBaseURL, model: AI_RULES.model };
  }
  if (ANTHROPIC_API_KEY) return { apiKey: ANTHROPIC_API_KEY, model: AI_RULES.anthropicModel };
  throw new Error("No model key: set AI_GATEWAY_API_KEY or ANTHROPIC_API_KEY.");
}
