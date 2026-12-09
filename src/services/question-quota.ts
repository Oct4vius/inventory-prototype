import type { AiRules } from "@/config/ai";
import type { QuestionLog } from "@/data/ports";

export type QuotaCheck = { allowed: true } | { allowed: false; retryAfterSeconds: number };

const MS_PER_MINUTE = 60_000;
const MS_PER_SECOND = 1_000;

/**
 * Per-user rate limit of "Ask the data": at most `maxQuestions` in a sliding window of
 * `windowMinutes`, counted in the user's own rows of ai_questions (shared by every serverless
 * instance, unlike an in-memory counter). reserve() counts and records in one atomic step, so
 * concurrent requests cannot all pass a count taken before any of them was recorded.
 */
export function createQuestionQuota({ log, rules, now }: { log: QuestionLog; rules: AiRules; now: () => Date }) {
  const { maxQuestions, windowMinutes } = rules.rateLimit;
  const windowMs = windowMinutes * MS_PER_MINUTE;

  return {
    /** Records the question if the user is under the limit; otherwise says how long to wait. */
    async reserve(question: string): Promise<QuotaCheck> {
      const asked = await log.reserve(question, { maxQuestions, windowMinutes });
      if (asked.length < maxQuestions) return { allowed: true };
      // Oldest first. A slot frees up when enough questions leave the window to drop below the max:
      // with exactly `maxQuestions` asked, that is the oldest one.
      const freesSlot = asked[asked.length - maxQuestions];
      const waitMs = freesSlot.getTime() + windowMs - now().getTime();
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(waitMs / MS_PER_SECOND)) };
    },
  };
}

export type QuestionQuota = ReturnType<typeof createQuestionQuota>;
