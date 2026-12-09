import { beforeEach, describe, expect, it, vi } from "vitest";
import { type AskResult, AskErrorSchema, AskResultSchema } from "@/ai/contracts";
import { AI_RULES } from "@/config/ai";

// The route's edges are mocked: no session cookies, no Supabase, no Anthropic.
const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  reserve: vi.fn(),
  ask: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/composition", () => ({
  getAskServices: async () => ({
    ask: { ask: mocks.ask },
    quota: { reserve: mocks.reserve },
  }),
}));

const { POST, maxDuration } = await import("./route");

const RESULT: AskResult = {
  status: "answered",
  answer: "SKU-001 runs out first.",
  items: [],
  reasoning: ["list_priorities showed SKU-001 at the top."],
  toolCalls: [],
  usage: { model: "claude-sonnet-5-5", modelTurns: 2, inputTokens: 10, outputTokens: 5, cacheReadInputTokens: 0 },
};

/** What the app's own page sends: same-origin JSON. `headers` overrides a header for one test. */
function post(body: unknown, { raw = false, headers = {} }: { raw?: boolean; headers?: Record<string, string> } = {}) {
  return new Request("http://localhost/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost", Host: "localhost", ...headers },
    body: raw ? (body as string) : JSON.stringify(body),
  });
}

async function read(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(response.headers.get("Content-Type")).toMatch(/application\/json/);
  return response.json();
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ id: "user-1", email: "ops@example.com" });
  mocks.reserve.mockResolvedValue({ allowed: true });
  mocks.ask.mockResolvedValue(RESULT);
});

describe("POST /api/ask", () => {
  it("answers a signed-in user's question, recording it first", async () => {
    const response = await POST(post({ question: "  What runs out first?  " }));

    expect(response.status).toBe(200);
    expect(AskResultSchema.parse(await read(response))).toEqual(RESULT);
    expect(mocks.reserve).toHaveBeenCalledWith("What runs out first?");
    expect(mocks.ask).toHaveBeenCalledWith("What runs out first?");
    expect(mocks.reserve.mock.invocationCallOrder[0]).toBeLessThan(mocks.ask.mock.invocationCallOrder[0]);
  });

  it("returns 401 without a session and never reaches the model", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const response = await POST(post({ question: "What runs out first?" }));

    expect(response.status).toBe(401);
    expect(AskErrorSchema.parse(await read(response)).code).toBe("unauthorized");
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it.each([
    ["from another site", { Origin: "https://evil.example" }, 403],
    ["without an Origin", { Origin: "" }, 403],
    ["as a plain-text body (what a cross-site form can send)", { "Content-Type": "text/plain" }, 415],
  ])("refuses a request %s before reading it", async (_, headers, status) => {
    const response = await POST(post({ question: "What runs out first?" }, { headers }));

    expect(response.status).toBe(status);
    expect(AskErrorSchema.parse(await read(response)).code).toBe("invalid_request");
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it.each([
    ["a malformed body", "{not json", true],
    ["a missing question", {}, false],
    ["a blank question", { question: "   " }, false],
    ["a too-long question", { question: "x".repeat(AI_RULES.question.maxLength + 1) }, false],
    ["a non-string question", { question: 42 }, false],
  ])("returns 400 for %s, without zod details", async (_, body, raw) => {
    const response = await POST(post(body, { raw }));

    expect(response.status).toBe(400);
    const error = AskErrorSchema.parse(await read(response));
    expect(error.code).toBe("invalid_request");
    expect(error.message).not.toMatch(/expected|issues|path/i);
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After when the user is over the limit", async () => {
    mocks.reserve.mockResolvedValue({ allowed: false, retryAfterSeconds: 754 });
    const response = await POST(post({ question: "What runs out first?" }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("754");
    expect(AskErrorSchema.parse(await read(response))).toMatchObject({ code: "rate_limited", retryAfterSeconds: 754 });
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it("returns a generic 500 when something throws, and logs the details on the server only", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.ask.mockRejectedValue(new Error("401 invalid x-api-key sk-ant-secret"));

    const response = await POST(post({ question: "What runs out first?" }));

    expect(response.status).toBe(500);
    const body = await read(response);
    expect(AskErrorSchema.parse(body).code).toBe("failed");
    expect(JSON.stringify(body)).not.toMatch(/sk-ant|x-api-key|Error/);
    expect(consoleError).toHaveBeenCalledWith("POST /api/ask failed", expect.any(Error));
    consoleError.mockRestore();
  });

  it("allows enough time for a few model turns", () => {
    expect(maxDuration).toBeGreaterThanOrEqual(60);
  });
});
