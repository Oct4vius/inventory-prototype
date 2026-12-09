import "server-only";
import { z } from "zod";

/**
 * Server-only secrets, validated with zod. The "server-only" import makes the build fail if a
 * Client Component ever imports this file, so the Anthropic key cannot reach the browser.
 */
const ServerEnvSchema = z.object({
  ANTHROPIC_API_KEY: z.string().startsWith("sk-ant-"),
});

/** Read lazily (not at import time) so builds without the key still compile. */
export function getAnthropicApiKey(): string {
  return ServerEnvSchema.parse({ ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY }).ANTHROPIC_API_KEY;
}
