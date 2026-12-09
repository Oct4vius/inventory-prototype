import { type AskError, AskRequestSchema, type AskResult } from "@/ai/contracts";
import { AI_RULES } from "@/config/ai";
import { getAskServices } from "@/lib/composition";
import { isJson, isSameOrigin } from "@/lib/request-checks";
import { getCurrentUser } from "@/lib/supabase/server";

/**
 * Seconds this route may run: up to AI_RULES.maxModelTurns model turns with thinking, plus the
 * tool queries. A literal, because Next reads segment config statically. Vercel caps it by plan.
 */
export const maxDuration = 120;

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: AskResult | AskError, status: number, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

/**
 * POST /api/ask { question } → AskResult. Thin: session, same-origin JSON, validation, rate limit, then the service.
 * Errors carry a code and a generic message; details are logged on the server only.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const user = await getCurrentUser();
    if (!user) return json({ code: "unauthorized", message: "Sign in to ask a question." }, 401);

    // The app always sends same-origin JSON. Anything else is a forged cross-site request.
    if (!isSameOrigin(request)) return json({ code: "invalid_request", message: "Request refused." }, 403);
    if (!isJson(request)) return json({ code: "invalid_request", message: "Send the question as JSON." }, 415);

    const body: unknown = await request.json().catch(() => null);
    const parsed = AskRequestSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        {
          code: "invalid_request",
          message: `Ask a question of 1 to ${AI_RULES.question.maxLength} characters.`,
        },
        400,
      );
    }

    // Counts and records the question in one step: a question counts even if answering it fails.
    const { ask, quota } = await getAskServices();
    const verdict = await quota.reserve(parsed.data.question);
    if (!verdict.allowed) {
      return json(
        {
          code: "rate_limited",
          message: `You can ask ${AI_RULES.rateLimit.maxQuestions} questions per ${AI_RULES.rateLimit.windowMinutes} minutes. Try again later.`,
          retryAfterSeconds: verdict.retryAfterSeconds,
        },
        429,
        { "Retry-After": String(verdict.retryAfterSeconds) },
      );
    }

    return json(await ask.ask(parsed.data.question), 200);
  } catch (error) {
    console.error("POST /api/ask failed", error);
    return json({ code: "failed", message: "Something went wrong. Please try again." }, 500);
  }
}
