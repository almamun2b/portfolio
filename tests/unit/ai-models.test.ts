import { simulateReadableStream, streamText, generateText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { firstThatAnswers, type ChatModel } from "@/server/core/ai/fallback";
import { splitModelId } from "@/lib/assistant/models";
import { createChatModel, createEmbedder } from "@/server/core/ai/models";
import { updateAiModelsSchema } from "@/lib/schemas/ai-models";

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

  it("knows no other company", () => {
    for (const id of ["gemini", "someone:model", "openai:", ":model"])
      expect(splitModelId(id)).toBeNull();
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

  it("names the model that answered, whether or not its company does", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const backup = (chunks: StreamPart[]) =>
      new MockLanguageModelV4({
        modelId: "backup",
        doStream: () =>
          Promise.resolve({ stream: simulateReadableStream({ chunks }) }),
        doGenerate: () =>
          Promise.resolve({
            content: [{ type: "text", text: "Hi" }],
            finishReason: finish.finishReason,
            usage,
            warnings: [],
          }),
      });
    const nameOf = async (chunks: StreamPart[]) => {
      const chat = firstThatAnswers([broken(), backup(chunks)]);
      return (await answer(chat).finalStep).response.modelId;
    };
    expect(await nameOf(says("Hi"))).toBe("backup");
    const [start, ...rest] = says("Hi");
    expect(
      await nameOf([
        ...(start ? [start] : []),
        { type: "response-metadata", modelId: "backup-2026" },
        ...rest,
      ]),
    ).toBe("backup-2026");
    const { finalStep } = await generateText({
      model: firstThatAnswers([broken(), backup([])]),
      prompt: "Hi",
    });
    expect(finalStep.response.modelId).toBe("backup");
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
  const ids = ["google:gemini-3.5-flash-lite", "openrouter:openrouter/free"];

  it("has none without a key", () => {
    expect(createChatModel(ids, {})).toBeNull();
    expect(createEmbedder({ openai: "key" })).toBeNull();
  });

  it("uses what has a key, the main one first", () => {
    const both = { google: "key", openrouter: "key" };
    expect(createChatModel(ids, both)?.modelId).toBe("gemini-3.5-flash-lite");
    expect(createChatModel(ids, { openrouter: "key" })?.modelId).toBe(
      "openrouter/free",
    );
    expect(createEmbedder(both)?.id).toBe("google:gemini-embedding-2@768");
  });

  it("can be chosen once each, and the backups can be left out", () => {
    const [mainModel = ""] = ids;
    const parse = (more: object) =>
      updateAiModelsSchema.safeParse({ mainModel, dailyLimit: "50", ...more });
    expect(parse({ firstBackup: "none", secondBackup: "" }).data).toEqual({
      mainModel,
      firstBackup: "",
      secondBackup: "",
      dailyLimit: 50,
    });
    expect(parse({ firstBackup: mainModel }).error?.issues[0]?.path).toEqual([
      "firstBackup",
    ]);
    expect(
      parse({ firstBackup: ids[1], secondBackup: ids[1] }).error?.issues[0]
        ?.path,
    ).toEqual(["secondBackup"]);
    expect(parse({ mainModel: "someone:model" }).success).toBe(false);
    expect(parse({ dailyLimit: "0" }).success).toBe(false);
  });
});
