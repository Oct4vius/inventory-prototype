/**
 * Settings of "Ask the data". Like the business rules, they live only here: the route,
 * the orchestration, the prompt and the UI read them, never hard-code them.
 */
export const AI_RULES = {
  /**
   * GPT-5.2 through Vercel AI Gateway, chosen Dec 9: the Anthropic account could not be topped up,
   * and GPT-5.2 is the strongest model on the gateway's free tier. It passed 11/11 golden questions
   * at about $0.01 a question. The gateway serves it through the same Anthropic Messages API, so the
   * SDK, the tool loop and the tools are unchanged. Model ids are "creator/model".
   */
  model: "openai/gpt-5.2",
  gatewayBaseURL: "https://ai-gateway.vercel.sh",
  /** Used only when calling the Anthropic API directly (ANTHROPIC_API_KEY set, no gateway key). */
  anthropicModel: "claude-sonnet-5-5",
  /** Thinking depth. "medium" suits multi-step tool use; the gateway maps it to the model's reasoning effort. */
  effort: "medium",
  /** Cap on one model response (thinking + text + tool calls). */
  maxOutputTokens: 16_000,
  /** Model turns per question (one turn may call several tools). Stops a runaway loop. */
  maxModelTurns: 6,
  /**
   * Tool calls run in one turn; extra calls get an error result instead of running. Bounds the
   * database reads and the context one question can cost. The demo questions need at most 5.
   */
  maxToolCallsPerTurn: 8,
  /** Most rows one tool returns, so a broad question cannot flood the context. */
  maxToolRows: 50,
  /** Most entries in a list answer; the tables under the answer carry the rest. */
  maxAnswerItems: 5,
  /** Rows a list tool returns when the model does not ask for a number (below the cap on purpose). */
  defaultToolRows: 20,
  /** Weeks of sales history returned when the model does not ask for a number. */
  defaultSalesWeeks: 26,
  question: { maxLength: 500 },
  /** Per user, counted in the ai_questions table (works across serverless instances). */
  rateLimit: { maxQuestions: 20, windowMinutes: 60 },
} as const;

export type AiRules = typeof AI_RULES;
