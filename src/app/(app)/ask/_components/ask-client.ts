import { type AskError, AskErrorSchema, type AskResult, AskResultSchema } from "@/ai/contracts";
import { AI_RULES } from "@/config/ai";

/** Where the question goes. The route checks the session, the rate limit and the input again. */
export const ASK_ENDPOINT = "/api/ask";

export type AskFailure = { code: AskError["code"]; retryAfterSeconds?: number };
export type AskOutcome = { ok: true; result: AskResult } | ({ ok: false } & AskFailure);

/** Status codes whose meaning is clear even when the body is not ours (e.g. the proxy's 401). */
const CODE_BY_STATUS: Partial<Record<number, AskError["code"]>> = {
  400: "invalid_request",
  401: "unauthorized",
  429: "rate_limited",
};

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Reads a response of POST /api/ask. Pure, so every branch is unit-tested.
 * - 200 must match AskResultSchema; anything else there is a failure, never a half-shown answer.
 * - Errors use the AskError code when the body has one; otherwise the status decides
 *   (the proxy answers 401 with its own body), and an HTML page from a timeout is "failed".
 */
export function parseAskResponse(status: number, bodyText: string): AskOutcome {
  const body = parseJson(bodyText);

  if (status === 200) {
    const result = AskResultSchema.safeParse(body);
    return result.success ? { ok: true, result: result.data } : { ok: false, code: "failed" };
  }

  const error = AskErrorSchema.safeParse(body);
  if (error.success) {
    const { code, retryAfterSeconds } = error.data;
    return retryAfterSeconds === undefined ? { ok: false, code } : { ok: false, code, retryAfterSeconds };
  }
  return { ok: false, code: CODE_BY_STATUS[status] ?? "failed" };
}

/** Sends one question. Never throws: a network error is a "failed" outcome like any other. */
export async function askQuestion(question: string, fetchImpl: typeof fetch = fetch): Promise<AskOutcome> {
  try {
    const response = await fetchImpl(ASK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    return parseAskResponse(response.status, await response.text());
  } catch {
    return { ok: false, code: "failed" };
  }
}

/** What the screen says when a question gets no answer. */
export type FailureCopy = {
  /** "error": something broke. "notice": nothing broke, the user just has to wait or sign in. */
  tone: "error" | "notice";
  title: string;
  description: string;
  /** Show a "Try again" that re-sends the same question. */
  canRetry: boolean;
  /** Show a link to the sign-in page. */
  signIn: boolean;
};

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** 60 -> "hour", 120 -> "2 hours", 30 -> "30 minutes". */
function windowLabel(minutes: number): string {
  if (minutes % 60 !== 0) return plural(minutes, "minute");
  const hours = minutes / 60;
  return hours === 1 ? "hour" : plural(hours, "hour");
}

/** Whole minutes, rounded up so the user never comes back too early. */
function waitLabel(seconds: number): string {
  return plural(Math.max(1, Math.ceil(seconds / 60)), "minute");
}

/** Plain-words copy per failure code (a map, so a new code is a type error until it has copy). */
const FAILURE_COPY: Record<AskError["code"], (failure: AskFailure) => FailureCopy> = {
  rate_limited: ({ retryAfterSeconds }) => {
    const { maxQuestions, windowMinutes } = AI_RULES.rateLimit;
    const wait =
      retryAfterSeconds === undefined
        ? "Try again a little later."
        : `You can ask again in about ${waitLabel(retryAfterSeconds)}.`;
    return {
      tone: "notice",
      title: "Question limit reached",
      description: `You've asked ${maxQuestions} questions in the last ${windowLabel(windowMinutes)}, the most allowed. ${wait}`,
      canRetry: false,
      signIn: false,
    };
  },
  unauthorized: () => ({
    tone: "notice",
    title: "Your session has ended",
    description: "Sign in again to keep asking questions.",
    canRetry: false,
    signIn: true,
  }),
  invalid_request: () => ({
    tone: "error",
    title: "We couldn't read that question",
    description: `Write a question of 1 to ${AI_RULES.question.maxLength} characters and ask again.`,
    canRetry: false,
    signIn: false,
  }),
  failed: () => ({
    tone: "error",
    title: "We couldn't answer that right now",
    description: "Something went wrong while checking the data. Try again in a moment.",
    canRetry: true,
    signIn: false,
  }),
};

/** What to show for a failed question. Limits come from AI_RULES, never hard-coded. */
export function failureCopy(failure: AskFailure): FailureCopy {
  return FAILURE_COPY[failure.code](failure);
}
