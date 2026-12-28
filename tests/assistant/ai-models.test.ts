import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { generateText, streamText } from "ai";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type * as Db from "@/server/core/db";
import type * as Reader from "@/server/modules/ai-models/ai-models.reader";
import type * as Service from "@/server/modules/ai-models/ai-models.service";
import { startFakeModels } from "../e2e/fake-models";

vi.mock("@/server/core/request-context", () => ({
  getClientIp: () => Promise.resolve("203.0.113.1"),
  getUserAgent: () => Promise.resolve("test"),
}));
vi.mock("@/server/modules/auth/auth.guard", async () => {
  const { db } = await import("@/server/core/db");
  const admin = () =>
    db.user.findFirstOrThrow({ select: { id: true, role: true } });
  return { requireAccess: admin, assertAccess: admin };
});

const KEY = "sk-test-0123456789-abcd";
const GOOGLE = "AIza-test-0123456789-wxyz";

let server: Server;
let db: (typeof Db)["db"];
let service: typeof Service & typeof Reader;

beforeAll(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  server = startFakeModels(0);
  await new Promise((done) => server.once("listening", done));
  const { port } = server.address() as AddressInfo;
  vi.stubEnv("AI_BASE_URL", `http://127.0.0.1:${String(port)}`);
  vi.resetModules();
  ({ db } = await import("@/server/core/db"));
  service = {
    ...(await import("@/server/modules/ai-models/ai-models.reader")),
    ...(await import("@/server/modules/ai-models/ai-models.service")),
  };
  await db.siteSetting.deleteMany({ where: { key: { startsWith: "ai" } } });
});
afterAll(async () => {
  server.close();
  await db.$disconnect();
});

const chosen = (mainModel: string, firstBackup = "") =>
  service.updateAiModels({
    mainModel,
    firstBackup,
    secondBackup: "",
    dailyLimit: 40,
  });

describe("the models of the settings", () => {
  it("has a choice to start from, and no model without a key", async () => {
    const before = await service.getAiModels();
    expect(before.models[0]).toBe("google:gemini-3.5-flash-lite");
    expect(before.keys.every(({ state }) => state === "none")).toBe(true);
    expect(await service.getModels()).toEqual({ chat: null, embedder: null });
  });

  it("keeps a key sealed, and shows only its end", async () => {
    await service.saveAiKey("openai", KEY);
    await service.saveAiKey("google", GOOGLE);
    const rows = JSON.stringify([
      await db.siteSetting.findMany(),
      await db.auditLog.findMany(),
    ]);
    const shown = JSON.stringify(await service.getAiModels());
    for (const text of [rows, shown])
      for (const key of [KEY, GOOGLE])
        expect(text).not.toContain(key.slice(0, 12));
    expect(shown).toContain('"end":"abcd"');
    expect(
      await db.auditLog.count({
        where: { action: "assistant.key.save", targetId: "openai" },
      }),
    ).toBe(1);
  });

  it("counts from the next question on", async () => {
    await chosen("openai:gpt-6-luna");
    expect((await service.getModels()).chat?.modelId).toBe("gpt-6-luna");
    await chosen("google:gemini-3.8-flash", "openai:gpt-6-luna");
    const { chat, embedder } = await service.getModels();
    expect(chat?.modelId).toBe("gemini-3.8-flash");
    expect(embedder).not.toBeNull();
    expect(await service.getDailyLimit()).toBe(40);
    expect(await service.getChatModelIds()).toEqual([
      "google:gemini-3.8-flash",
      "openai:gpt-6-luna",
    ]);
  });

  it("lets the backup answer when the main model's key is refused", async () => {
    await service.saveAiKey("google", "a-wrong-key-0123456789");
    const { chat } = await service.getModels();
    if (!chat) throw new Error("There is no model.");
    const result = streamText({ model: chat, prompt: "Say hello" });
    expect(await result.text).toBe("Hello there!");
    expect((await result.finalStep).response.modelId).toBe("gpt-6-luna");
  });

  it("tries a model on its own, without its backup", async () => {
    const main = await service.getModelForTest("google:gemini-3.8-flash");
    await expect(
      generateText({ model: main, prompt: "Say hello", maxRetries: 0 }),
    ).rejects.toThrow();
    await expect(service.getModelForTest("groq:fake/new")).rejects.toThrow(
      "Save a key for Groq first",
    );
  });

  it("lists what a company offers, once it has a key", async () => {
    const list = await service.listAiModels("openai");
    expect(list.map(({ id }) => id)).toContain("openai:gpt-fake-new");
    await expect(service.listAiModels("groq")).rejects.toThrow("Save a key");
    await expect(service.listAiModels("google")).rejects.toThrow(
      "doesn't accept the key",
    );
    expect((await service.listAiModels("openrouter")).length).toBe(2);
  });

  it("says so when a key can't be opened any more", async () => {
    await db.siteSetting.update({
      where: { key: "aiKey.openai" },
      data: { value: { sealed: "v1.a.b.c", end: "abcd" } },
    });
    const { keys } = await service.getAiModels();
    expect(keys.find(({ provider }) => provider === "openai")?.state).toBe(
      "unreadable",
    );
    expect(await service.getChatModelIds()).toEqual([
      "google:gemini-3.8-flash",
    ]);
  });

  it("forgets a deleted key", async () => {
    await service.deleteAiKey("google");
    await service.deleteAiKey("openai");
    expect(await service.getModels()).toEqual({ chat: null, embedder: null });
    await expect(service.deleteAiKey("openai")).rejects.toThrow(
      "no key any more",
    );
  });
});
