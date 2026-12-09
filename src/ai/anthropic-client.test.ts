import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { isContentFilterRejection } from "./anthropic-client";

const badRequest = (message: string) =>
  Anthropic.APIError.generate(400, { type: "error", error: { type: "invalid_request_error", message } }, message, new Headers());

describe("isContentFilterRejection", () => {
  it("spots a provider content-filter 400", () => {
    expect(
      isContentFilterRejection(
        badRequest("The response was filtered due to the prompt triggering Azure OpenAI's content management policy."),
      ),
    ).toBe(true);
  });

  it("leaves every other error alone", () => {
    expect(isContentFilterRejection(badRequest("max_tokens: field required"))).toBe(false);
    expect(isContentFilterRejection(new Error("content filter"))).toBe(false);
  });
});
