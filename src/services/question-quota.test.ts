import { describe, expect, it } from "vitest";
import { AI_RULES } from "@/config/ai";
import { FakeQuestionLog } from "@/data/fakes/question-log";
import { createQuestionQuota } from "./question-quota";

const { maxQuestions, windowMinutes } = AI_RULES.rateLimit;
const NOW = new Date("2026-12-10T15:00:00.000Z");
const WINDOW_MS = windowMinutes * 60_000;
const now = () => NOW;
const QUESTION = "Which products run out first?";

/** `count` questions, the first `oldestAgoMs` before NOW, then one second apart. */
function askedAt(count: number, oldestAgoMs: number): Date[] {
  return Array.from({ length: count }, (_, i) => new Date(NOW.getTime() - oldestAgoMs + i * 1_000));
}

function quotaWith(dates: Date[]) {
  const log = new FakeQuestionLog(now, dates);
  return { log, quota: createQuestionQuota({ log, rules: AI_RULES, now }) };
}

describe("createQuestionQuota", () => {
  it("allows a question with no history", async () => {
    expect(await quotaWith([]).quota.reserve(QUESTION)).toEqual({ allowed: true });
  });

  it("allows a question below the limit", async () => {
    const { quota } = quotaWith(askedAt(maxQuestions - 1, 10 * 60_000));
    expect(await quota.reserve(QUESTION)).toEqual({ allowed: true });
  });

  it("blocks at the limit and says when the oldest question leaves the window", async () => {
    // Oldest asked 10 minutes ago: it leaves the window in windowMinutes − 10 minutes.
    const { quota } = quotaWith(askedAt(maxQuestions, 10 * 60_000));
    expect(await quota.reserve(QUESTION)).toEqual({ allowed: false, retryAfterSeconds: (windowMinutes - 10) * 60 });
  });

  it("rounds the wait up to whole seconds", async () => {
    const { quota } = quotaWith(askedAt(maxQuestions, 10 * 60_000 + 500));
    expect(await quota.reserve(QUESTION)).toEqual({ allowed: false, retryAfterSeconds: (windowMinutes - 10) * 60 });
  });

  it("counts a question asked exactly one window ago, and asks to retry in at least 1 second", async () => {
    const { quota } = quotaWith(askedAt(maxQuestions, WINDOW_MS));
    expect(await quota.reserve(QUESTION)).toEqual({ allowed: false, retryAfterSeconds: 1 });
  });

  it("ignores questions older than the window", async () => {
    const { quota } = quotaWith(askedAt(maxQuestions, WINDOW_MS + 1));
    // The oldest is 1 ms outside the window, so only maxQuestions − 1 count.
    expect(await quota.reserve(QUESTION)).toEqual({ allowed: true });
  });

  it("after an overshoot, waits until enough questions leave the window", async () => {
    // maxQuestions + 2 asked (e.g. rows from before the limit was atomic): the third oldest frees the slot.
    const { quota } = quotaWith(askedAt(maxQuestions + 2, 10 * 60_000));
    expect(await quota.reserve(QUESTION)).toEqual({ allowed: false, retryAfterSeconds: (windowMinutes - 10) * 60 + 2 });
  });

  it("records the question when it is allowed", async () => {
    const { log, quota } = quotaWith([]);
    await quota.reserve(QUESTION);
    expect(log.questions).toEqual([{ question: QUESTION, askedAt: NOW }]);
  });

  it("does not record a question over the limit", async () => {
    const { log, quota } = quotaWith(askedAt(maxQuestions, 10 * 60_000));
    await quota.reserve(QUESTION);
    expect(log.questions).toHaveLength(maxQuestions);
  });

  it("lets exactly the remaining questions through when requests arrive at the same time", async () => {
    const { quota } = quotaWith(askedAt(maxQuestions - 2, 10 * 60_000));
    const verdicts = await Promise.all(Array.from({ length: 10 }, () => quota.reserve(QUESTION)));
    expect(verdicts.filter((verdict) => verdict.allowed)).toHaveLength(2);
  });
});
