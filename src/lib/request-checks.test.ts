import { describe, expect, it } from "vitest";
import { isJson, isSameOrigin } from "./request-checks";

function request(headers: Record<string, string>): Request {
  return new Request("https://app.example.com/api/ask", { method: "POST", headers });
}

describe("isSameOrigin", () => {
  it("accepts an Origin that matches the host", () => {
    expect(isSameOrigin(request({ origin: "https://app.example.com", host: "app.example.com" }))).toBe(true);
  });

  it("uses the first x-forwarded-host behind a proxy", () => {
    const headers = { origin: "https://app.example.com", host: "internal:3000", "x-forwarded-host": "app.example.com, x" };
    expect(isSameOrigin(request(headers))).toBe(true);
  });

  it("rejects another site, a missing Origin and an Origin that is not a URL", () => {
    expect(isSameOrigin(request({ origin: "https://evil.example", host: "app.example.com" }))).toBe(false);
    expect(isSameOrigin(request({ host: "app.example.com" }))).toBe(false);
    expect(isSameOrigin(request({ origin: "null", host: "app.example.com" }))).toBe(false);
  });

  it("compares the port too", () => {
    expect(isSameOrigin(request({ origin: "http://localhost:3001", host: "localhost:3000" }))).toBe(false);
  });
});

describe("isJson", () => {
  it("accepts application/json with or without a charset", () => {
    expect(isJson(request({ "content-type": "application/json" }))).toBe(true);
    expect(isJson(request({ "content-type": "Application/JSON; charset=utf-8" }))).toBe(true);
  });

  it("rejects the content types a cross-site form can send, and a missing one", () => {
    expect(isJson(request({ "content-type": "text/plain" }))).toBe(false);
    expect(isJson(request({ "content-type": "application/x-www-form-urlencoded" }))).toBe(false);
    expect(isJson(request({}))).toBe(false);
  });
});
