import { APICallError } from "ai";
import { describe, expect, it } from "vitest";
import { stopOf } from "@/server/modules/assistant/assistant.embedding";
import { quotaError } from "../assistant/fake-embedder";

const refused = (statusCode: number, message = "No.") =>
  new APICallError({
    message,
    statusCode,
    url: "https://example.com",
    requestBodyValues: {},
  });

describe("stopOf", () => {
  it("tells the quota of a minute from the one of a day", () => {
    expect(stopOf(quotaError("Minute", "34.07s"))).toMatchObject({
      reason: "minute",
      retryIn: 36,
    });
    // Google sends a delay here too, but it means nothing.
    const day = stopOf(quotaError("Day", "3s"));
    expect(day.reason).toBe("day");
    expect(day.retryIn).toBeUndefined();
  });

  it("waits a minute when Google doesn't say how long", () => {
    expect(stopOf(refused(429))).toMatchObject({
      reason: "minute",
      retryIn: 60,
    });
  });

  it("tries again when Google has a problem, not when the key is wrong", () => {
    expect(stopOf(refused(503)).reason).toBe("busy");
    expect(stopOf(refused(400, "API key not valid."))).toEqual({
      reason: "error",
      message:
        "Google Gemini doesn't accept the key. Copy it there again and save it here.",
    });
  });
});
