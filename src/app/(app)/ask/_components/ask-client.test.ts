import { describe, expect, it, vi } from "vitest";
import { AskResultSchema } from "@/ai/contracts";
import { AI_RULES } from "@/config/ai";
import { ASK_ENDPOINT, askQuestion, failureCopy, parseAskResponse } from "./ask-client";
import { CANNOT_ANSWER_RESULT, FAILED_TOOL_CALL, STOCKOUT_RESULT } from "./fixtures";

const json = (value: unknown) => JSON.stringify(value);

describe("fixtures", () => {
  it("match the AskResult contract", () => {
    expect(AskResultSchema.parse(STOCKOUT_RESULT)).toEqual(STOCKOUT_RESULT);
    expect(AskResultSchema.parse(CANNOT_ANSWER_RESULT)).toEqual(CANNOT_ANSWER_RESULT);
    expect(AskResultSchema.parse({ ...CANNOT_ANSWER_RESULT, toolCalls: [FAILED_TOOL_CALL] }).toolCalls).toHaveLength(1);
  });
});

describe("parseAskResponse", () => {
  it("returns the result of a valid 200", () => {
    expect(parseAskResponse(200, json(STOCKOUT_RESULT))).toEqual({ ok: true, result: STOCKOUT_RESULT });
  });

  it("keeps a cannot_answer result as a result, not an error", () => {
    const outcome = parseAskResponse(200, json(CANNOT_ANSWER_RESULT));
    expect(outcome.ok && outcome.result.status).toBe("cannot_answer");
  });

  it("treats a 200 that breaks the contract as a failure", () => {
    expect(parseAskResponse(200, json({ answer: "42" }))).toEqual({ ok: false, code: "failed" });
    expect(parseAskResponse(200, "<html>oops</html>")).toEqual({ ok: false, code: "failed" });
  });

  it("uses the code of an AskError body", () => {
    const body = json({ code: "rate_limited", message: "Too many questions.", retryAfterSeconds: 754 });
    expect(parseAskResponse(429, body)).toEqual({ ok: false, code: "rate_limited", retryAfterSeconds: 754 });
    expect(parseAskResponse(500, json({ code: "failed", message: "Something went wrong." }))).toEqual({
      ok: false,
      code: "failed",
    });
  });

  it("maps the proxy's 401 (not an AskError body) to unauthorized", () => {
    expect(parseAskResponse(401, json({ error: "Not signed in." }))).toEqual({ ok: false, code: "unauthorized" });
  });

  it("falls back on the status when the body is not ours", () => {
    expect(parseAskResponse(429, "")).toEqual({ ok: false, code: "rate_limited" });
    expect(parseAskResponse(400, "Bad Request")).toEqual({ ok: false, code: "invalid_request" });
  });

  it("treats an HTML timeout page as a failure", () => {
    expect(parseAskResponse(504, "<!DOCTYPE html><title>Gateway Timeout</title>")).toEqual({
      ok: false,
      code: "failed",
    });
  });
});

describe("askQuestion", () => {
  it("posts the question as JSON to the ask route", async () => {
    const fetchImpl = vi.fn(async () => new Response(json(STOCKOUT_RESULT), { status: 200 }));
    const outcome = await askQuestion("Which products will run out?", fetchImpl);

    expect(outcome).toEqual({ ok: true, result: STOCKOUT_RESULT });
    expect(fetchImpl).toHaveBeenCalledWith(ASK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json({ question: "Which products will run out?" }),
    });
  });

  it("turns a network error into a failure instead of throwing", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(askQuestion("Anything?", fetchImpl)).resolves.toEqual({ ok: false, code: "failed" });
  });
});

describe("failureCopy", () => {
  it("states the limit from config and the wait in whole minutes, rounded up", () => {
    const copy = failureCopy({ code: "rate_limited", retryAfterSeconds: 61 });
    expect(copy.tone).toBe("notice");
    expect(copy.canRetry).toBe(false);
    expect(copy.description).toContain(`${AI_RULES.rateLimit.maxQuestions} questions`);
    expect(copy.description).toContain("about 2 minutes");
  });

  it("never says zero minutes and says one minute in the singular", () => {
    expect(failureCopy({ code: "rate_limited", retryAfterSeconds: 5 }).description).toContain("about 1 minute.");
  });

  it("still helps when the wait is unknown", () => {
    expect(failureCopy({ code: "rate_limited" }).description).toContain("Try again a little later.");
  });

  it("names the window in plain words", () => {
    // 60 minutes in config reads "in the last hour".
    expect(AI_RULES.rateLimit.windowMinutes).toBe(60);
    expect(failureCopy({ code: "rate_limited" }).description).toContain("in the last hour");
  });

  it("sends an expired session to sign in, without a retry", () => {
    expect(failureCopy({ code: "unauthorized" })).toMatchObject({ tone: "notice", signIn: true, canRetry: false });
  });

  it("states the question length limit from config", () => {
    const copy = failureCopy({ code: "invalid_request" });
    expect(copy.description).toContain(`1 to ${AI_RULES.question.maxLength} characters`);
    expect(copy.canRetry).toBe(false);
  });

  it("offers a retry when the answer failed", () => {
    expect(failureCopy({ code: "failed" })).toMatchObject({ tone: "error", canRetry: true, signIn: false });
  });
});
