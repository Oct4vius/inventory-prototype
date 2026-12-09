/**
 * Settings of "Ask the data". Like the business rules, they live only here: the route,
 * the orchestration, the prompt and the UI read them, never hard-code them.
 */
export const AI_RULES = {
  /** Claude Sonnet 5.5, chosen Dec 9: enough for picking tools and explaining results, half the cost of Opus 5.5. */
  model: "claude-sonnet-5-5",
  /**
   * The same model through Vercel AI Gateway (used when AI_GATEWAY_API_KEY is set): same
   * Anthropic Messages API, billed through Vercel. The gateway names models "creator/model".
   */
  gateway: { baseURL: "https://ai-gateway.vercel.sh", model: "anthropic/claude-sonnet-5.5" },
  /** Thinking depth. "medium" is the recommended start for multi-step tool use on Sonnet 5.5. */
  effort: "medium",
  /** Cap on one model response (thinking + text + tool calls). */
  maxOutputTokens: 16_000,
  /** Model turns per question (one turn may call several tools). Stops a runaway loop. */
  maxModelTurns: 6,
  /** Most rows one tool returns, so a broad question cannot flood the context. */
  maxToolRows: 50,
  /** Rows a list tool returns when the model does not ask for a number (below the cap on purpose). */
  defaultToolRows: 20,
  /** Weeks of sales history returned when the model does not ask for a number. */
  defaultSalesWeeks: 26,
  question: { maxLength: 500 },
  /** Per user, counted in the ai_questions table (works across serverless instances). */
  rateLimit: { maxQuestions: 20, windowMinutes: 60 },
} as const;

export type AiRules = typeof AI_RULES;
