import { simulateReadableStream, streamText, generateText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { firstThatAnswers, type ChatModel } from "@/server/core/ai/fallback";
import { splitModelId } from "@/server/core/ai/providers";

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};
const finish = {
  type: "finish" as const,
  finishReason: { unified: "stop" as const, raw: "stop" },
  usage,
};

type StreamPart = Parameters<
  typeof simulateReadableStream<
    Awaited<ReturnType<ChatModel["doStream"]>>["stream"] extends ReadableStream<
      infer P
    >
      ? P
      : never
  >
>[0]["chunks"][number];

const says = (text: string): StreamPart[] => [
  { type: "stream-start", warnings: [] },
  { type: "text-start", id: "1" },
  { type: "text-delta", id: "1", delta: text },
  { type: "text-end", id: "1" },
  finish,
];

const model = (chunks: StreamPart[]) =>
  new MockLanguageModelV4({
    doStream: () =>
      Promise.resolve({ stream: simulateReadableStream({ chunks }) }),
  });
const broken = () =>
  new MockLanguageModelV4({
    doStream: () => Promise.reject(new Error("quota")),
    doGenerate: () => Promise.reject(new Error("quota")),
  });
const silent = () =>
  new MockLanguageModelV4({
    doStream: ({ abortSignal }) =>
      new Promise((_, reject) => {
        abortSignal?.addEventListener("abort", () => {
          reject(abortSignal.reason as Error);
        });
      }),
  });

const answer = (chat: ChatModel, abortSignal?: AbortSignal) =>
  streamText({
    model: chat,
    prompt: "Hi",
    maxRetries: 0,
    abortSignal,
    onError: () => undefined,
  });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("splitModelId", () => {
  it("splits at the first colon only", () => {
    expect(splitModelId("openrouter:maker/model:free")).toEqual([
      "openrouter",
      "maker/model:free",
    ]);
  });
});

describe("firstThatAnswers", () => {
  it("asks only the first model when it answers", async () => {
    const second = model(says("second"));
    const chat = firstThatAnswers([model(says("first")), second]);
    expect(await answer(chat).text).toBe("first");
    expect(second.doStreamCalls).toHaveLength(0);
  });

  it("goes to the next one when a model refuses, fails before its first word, or says nothing in time", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const early: StreamPart[] = [
      { type: "stream-start", warnings: [] },
      { type: "error", error: new Error("overloaded") },
    ];
    for (const first of [broken(), model(early), silent()]) {
      const chat = firstThatAnswers([first, model(says("second"))], 50);
      expect(await answer(chat).text).toBe("second");
    }
  });

  it("stays with a model that has begun, also when it breaks off", async () => {
    const second = model(says("second"));
    const cut: StreamPart[] = [
      { type: "text-start", id: "1" },
      { type: "text-delta", id: "1", delta: "Half" },
      { type: "error", error: new Error("gone") },
    ];
    const chat = firstThatAnswers([model(cut), second]);
    let text = "";
    for await (const part of answer(chat).textStream) text += part;
    expect(text).toBe("Half");
    expect(second.doStreamCalls).toHaveLength(0);
  });

  it("doesn't bother another model once the visitor stopped", async () => {
    const second = model(says("second"));
    const stop = new AbortController();
    const result = answer(firstThatAnswers([silent(), second]), stop.signal);
    setTimeout(() => {
      stop.abort();
    }, 10);
    await result.consumeStream();
    expect(second.doStreamCalls).toHaveLength(0);
  });

  it("fails when every model does", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(
      generateText({
        model: firstThatAnswers([broken(), broken()]),
        prompt: "Hi",
        maxRetries: 0,
      }),
    ).rejects.toThrow("quota");
  });
});

describe("the models of the settings", () => {
  const load = async (vars: Record<string, string>) => {
    for (const name of ["GOOGLE_GENERATIVE_AI_API_KEY", "OPENROUTER_API_KEY"])
      vi.stubEnv(name, "");
    for (const [name, value] of Object.entries(vars)) vi.stubEnv(name, value);
    vi.resetModules();
    return import("@/server/core/ai/models");
  };
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("has none without a key", async () => {
    const models = await load({});
    expect(models.getChatModel()).toBeNull();
    expect(models.getEmbedder()).toBeNull();
  });

  it("uses what has a key, the main one first", async () => {
    const both = await load({
      GOOGLE_GENERATIVE_AI_API_KEY: " key\n",
      OPENROUTER_API_KEY: "key",
    });
    expect(both.chatModelIds()).toEqual([
      "google:gemini-3.5-flash-lite",
      "openrouter:openrouter/free",
    ]);
    expect(both.getEmbedder()?.id).toBe("google:gemini-embedding-2@768");

    const one = await load({ OPENROUTER_API_KEY: "key" });
    expect(one.getChatModel()?.modelId).toBe("openrouter/free");
    expect(one.getEmbedder()).toBeNull();
  });

  it("refuses a provider it doesn't know", async () => {
    await expect(
      load({ ASSISTANT_CHAT_MODEL: "gemini-3.5-flash-lite" }),
    ).rejects.toThrow("provider:model");
  });
});
