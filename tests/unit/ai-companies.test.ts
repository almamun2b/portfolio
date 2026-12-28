import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { streamText, tool } from "ai";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  DEFAULT_MODELS,
  isPaid,
  MODELS,
  modelName,
  PROVIDERS,
  splitModelId,
} from "@/lib/assistant/models";
import type * as Catalogue from "@/server/core/ai/catalogue";
import type * as Models from "@/server/core/ai/models";
import type * as Problem from "@/server/core/ai/problem";
import { startFakeModels } from "../e2e/fake-models";

vi.mock("server-only", () => ({}));

// The real provider packages against the stand-in: that each company's
// address, key and way of sending an answer fit together.

const KEYS = Object.fromEntries(PROVIDERS.map((name) => [name, `key-${name}`]));
let server: Server;
let models: typeof Models;
let catalogue: typeof Catalogue;
let problem: typeof Problem;

beforeAll(async () => {
  server = startFakeModels(0);
  await new Promise((done) => server.once("listening", done));
  const { port } = server.address() as AddressInfo;
  vi.stubEnv("AI_BASE_URL", `http://127.0.0.1:${String(port)}`);
  vi.resetModules();
  models = await import("@/server/core/ai/models");
  catalogue = await import("@/server/core/ai/catalogue");
  problem = await import("@/server/core/ai/problem");
});
afterAll(() => {
  vi.unstubAllEnvs();
  server.close();
});

async function ask(id: string, prompt: string, keys = KEYS) {
  const model = models.createChatModel([id], keys);
  if (!model) throw new Error("There is no model.");
  const result = streamText({
    model,
    instructions: "You are a test.",
    prompt,
    reasoning: "minimal",
    maxRetries: 0,
    tools: {
      offer_contact: tool({
        description: "Opens the contact form.",
        inputSchema: z.object({ subject: z.string(), message: z.string() }),
      }),
    },
    onError: () => undefined,
  });
  let text = "";
  const calls: string[] = [];
  for await (const part of result.stream) {
    if (part.type === "text-delta") text += part.text;
    else if (part.type === "tool-call") calls.push(part.toolName);
    else if (part.type === "error") throw part.error;
  }
  return { text, calls };
}

describe("the list of models", () => {
  it("has every model once, company by company", () => {
    const ids = MODELS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(splitModelId(id), id).not.toBeNull();
    const companies = ids.map((id) => id.slice(0, id.indexOf(":")));
    expect([...new Set(companies)]).toEqual([...PROVIDERS]);
    expect(companies).toEqual(
      PROVIDERS.flatMap((name) => companies.filter((other) => other === name)),
    );
    for (const id of DEFAULT_MODELS) expect(ids).toContain(id);
  });

  it("tells free from paid by the name, and calls what it doesn't know paid", () => {
    for (const { id, paid } of MODELS) expect(isPaid(id), id).toBe(paid);
    for (const id of [
      "groq:maker/anything",
      "google:gemini-3.8-flash-001",
      "google:gemma-9",
      "openrouter:maker/model:free",
    ])
      expect(isPaid(id), id).toBe(false);
    for (const id of [
      "google:gemini-9-unheard-of",
      "openrouter:maker/model",
      "alibaba:qwen9",
      "deepseek:deepseek-v9",
      "openai:gpt-9",
    ])
      expect(isPaid(id), id).toBe(true);
  });

  it("names a model and its company", () => {
    expect(modelName("openai:gpt-6-luna")).toBe("GPT-6 Luna (OpenAI)");
    expect(modelName("openrouter:maker/new:free")).toBe(
      "maker/new:free (OpenRouter)",
    );
  });
});

describe.each(PROVIDERS)("%s", (provider) => {
  const id = MODELS.find((model) => model.id.startsWith(`${provider}:`))?.id;
  if (!id) throw new Error("There is no model.");

  it("answers, and opens the contact form", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await ask(id, "Say hello")).toEqual({
      text: "Hello there!",
      calls: [],
    });
    expect(await ask(id, "What salary?")).toEqual({
      text: "This site doesn't mention a salary.",
      calls: ["offer_contact"],
    });
  });

  it("answers without tools and reasoning when a model refuses them", async () => {
    const { text } = await ask(`${provider}:plain-1`, "Say hello");
    expect(text).toBe("Hello there!");
  });

  it("says in plain words that a key is wrong", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error: unknown = await ask(id, "Say hello", {
      ...KEYS,
      [provider]: "wrong-key-123456",
    }).catch((reason: unknown) => reason);
    expect(problem.problemOf(error, provider)).toMatch(
      /doesn't accept the key/,
    );
  });

  it("lists the chat models it offers now", async () => {
    const list = await catalogue.listModels(provider, KEYS[provider]);
    const names = list.map((model) => model.id);
    expect(names.some((name) => name.includes("new"))).toBe(true);
    for (const id of names)
      expect(id).not.toMatch(/image|whisper|embedding|no-tools|wan9/);
    for (const { paid } of list) expect(typeof paid).toBe("boolean");
  });
});

describe("a company that thinks before it speaks", () => {
  it.each([
    ["deepseek", '"thinking":{"type":"disabled"}'],
    ["alibaba", '"reasoning_effort":"none"'],
  ])("%s is told not to", async (provider, asked) => {
    const sent = vi.spyOn(globalThis, "fetch");
    await ask(`${provider}:new-model`, "Say hello");
    const body = sent.mock.lastCall?.[1]?.body;
    sent.mockRestore();
    expect(body).toContain(asked);
  });

  it("still offers Qwen's models when there is no list", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("", { status: 404 }));
    const ids = (await catalogue.listModels("alibaba", "key")).map(
      ({ id }) => id,
    );
    expect(ids).toContain("alibaba:qwen4-max");
    await expect(catalogue.listModels("deepseek", "key")).rejects.toThrow(
      "Status 404",
    );
    fetch.mockRestore();
  });
});

describe("problemOf", () => {
  it("never repeats a key", () => {
    const said = problem.problemOf(
      new Error("Bad request for sk-proj-abcdef1234567890 today"),
      "openai",
    );
    expect(said).not.toContain("abcdef");
    expect(said).toContain("today");
  });
});
