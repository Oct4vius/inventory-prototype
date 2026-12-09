import { describe, expect, it } from "vitest";
import { AI_RULES } from "@/config/ai";
import { modelConnection } from "./model-env";

describe("modelConnection", () => {
  it("uses the AI Gateway when its key is set, even with an Anthropic key", () => {
    expect(modelConnection({ AI_GATEWAY_API_KEY: "gw-key", ANTHROPIC_API_KEY: "sk-ant-x" })).toEqual({
      apiKey: "gw-key",
      baseURL: AI_RULES.gateway.baseURL,
      model: AI_RULES.gateway.model,
    });
  });

  it("falls back to the Anthropic API", () => {
    expect(modelConnection({ ANTHROPIC_API_KEY: "sk-ant-x" })).toEqual({ apiKey: "sk-ant-x", model: AI_RULES.model });
  });

  it("treats an empty gateway key as unset", () => {
    expect(modelConnection({ AI_GATEWAY_API_KEY: "", ANTHROPIC_API_KEY: "sk-ant-x" }).baseURL).toBeUndefined();
  });

  it("fails without a key, and never echoes a malformed one", () => {
    expect(() => modelConnection({})).toThrow("No model key");
    expect(() => modelConnection({ ANTHROPIC_API_KEY: "secret-value" })).toThrow(/^((?!secret-value).)*$/);
  });
});
