import type { AiRules } from "@/config/ai";
import type { QuestionLog } from "@/data/ports";

export type QuotaCheck = { allowed: true } | { allowed: false; retryAfterSeconds: number };

const MS_PER_MINUTE = 60_000;
const MS_PER_SECOND = 1_000;

/**
 * Per-user rate limit of "Ask the data": at most `maxQuestions` in a sliding window of
 * `windowMinutes`, counted in the user's own rows of ai_questions (shared by every serverless
 * instance, unlike an in-memory counter). check() and record() are separate calls, so two requests
 * at the same instant can both pass: acceptable for a prototype, it can overshoot by one or two.
 */
export function createQuestionQuota({ log, rules, now }: { log: QuestionLog; rules: AiRules; now: () => Date }) {
  const { maxQuestions, windowMinutes } = rules.rateLimit;
  const windowMs = windowMinutes * MS_PER_MINUTE;

  return {
    async check(): Promise<QuotaCheck> {
      const current = now();
      const asked = await log.askedSince(new Date(current.getTime() - windowMs));
      if (asked.length < maxQuestions) return { allowed: true };
      // Oldest first. A slot frees up when enough questions leave the window to drop below the max:
      // with exactly `maxQuestions` asked, that is the oldest one.
      const freesSlot = asked[asked.length - maxQuestions];
      const waitMs = freesSlot.getTime() + windowMs - current.getTime();
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(waitMs / MS_PER_SECOND)) };
    },

    async record(question: string): Promise<void> {
      await log.record(question);
    },
  };
}

export type QuestionQuota = ReturnType<typeof createQuestionQuota>;
