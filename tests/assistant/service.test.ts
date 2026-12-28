import { MockLanguageModelV4 } from "ai/test";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { questionListParamsSchema } from "@/lib/schemas/assistant";
import { db } from "@/server/core/db";
import {
  deleteConversation,
  getAssistantStatus,
  getConversation,
  listQuestions,
} from "@/server/modules/assistant/assistant-admin.service";
import { syncKnowledge } from "@/server/modules/assistant/assistant.indexing";
import {
  ask,
  forgetConversation,
  getChatState,
  rateAnswer,
  runDailyJob,
} from "@/server/modules/assistant/assistant.service";
import { addTurn } from "@/server/modules/assistant/chat.repository";

interface State {
  /** A mock model, or null without a key. */
  model: unknown;
  enabled: boolean;
  ip: string;
}
const state = vi.hoisted((): State => ({
  model: null,
  enabled: true,
  ip: "203.0.113.1",
}));
vi.mock("@/server/modules/ai-models/ai-models.reader", () => ({
  getChatModelIds: () => Promise.resolve(state.model ? ["test:model"] : []),
  getModels: () => Promise.resolve({ chat: state.model, embedder: null }),
  getDailyLimit: () => Promise.resolve(300),
}));
vi.mock("@/server/modules/content/profile.service", async (original) => ({
  ...(await original<object>()),
  getAssistantEnabled: () => Promise.resolve(state.enabled),
  // The real one is cached, which only works inside Next.js.
  getProfile: () =>
    Promise.resolve({ name: "Md Abdul Mamun", shortName: "Mamun" }),
}));
vi.mock("@/server/core/request-context", () => ({
  getClientIp: () => Promise.resolve(state.ip),
  getUserAgent: () => Promise.resolve("test"),
}));
vi.mock("@/server/core/defer", () => ({ defer: () => undefined }));
vi.mock("@/server/modules/auth/auth.guard", () => {
  const admin = () =>
    db.user.findFirstOrThrow({ select: { id: true, role: true } });
  return { requireAccess: admin, assertAccess: admin };
});

const usage = {
  inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 10, text: 10, reasoning: 0 },
};
const model = () =>
  new MockLanguageModelV4({
    doStream: () =>
      Promise.resolve({
        stream: new ReadableStream({
          start(controller) {
            controller.enqueue({ type: "text-start", id: "1" });
            controller.enqueue({
              type: "text-delta",
              id: "1",
              delta: "Yes [1].",
            });
            controller.enqueue({ type: "text-end", id: "1" });
            controller.enqueue({
              type: "finish",
              finishReason: { unified: "stop", raw: "stop" },
              usage,
            });
            controller.close();
          },
        }),
      }),
  });

/** Asks and reads the whole answer, as a browser does. Gives back the token. */
async function askAll(question: string, token?: string): Promise<string> {
  const answer = await ask(question, token, new AbortController().signal);
  const reader = answer.stream.getReader();
  while (!(await reader.read()).done);
  return answer.token;
}
const list = (params: object = {}) =>
  listQuestions(questionListParamsSchema.parse(params));

beforeAll(() => syncKnowledge(null));
beforeEach(async () => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  state.model = model();
  state.enabled = true;
  await db.chatConversation.deleteMany();
  await db.rateLimit.deleteMany();
});
afterAll(() => db.$disconnect());

it("keeps every turn when the first ones of a conversation are saved at once", async () => {
  await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      addTurn("the same token", new Date(Date.now() + 60_000), {
        id: `turn-${String(i)}`,
        question: "Who is Mamun?",
        answer: "",
        outcome: "STOPPED",
        sources: [],
        contact: null,
        promptVersion: "1",
      }),
    ),
  );
  expect(await db.chatConversation.count()).toBe(1);
  expect(await db.chatTurn.count()).toBe(10);
});

describe("a visitor's conversation", () => {
  it("is kept behind the token, which the database doesn't have", async () => {
    const token = await askAll("Who is Mamun?");
    expect(await askAll("Really?", token)).toBe(token);
    const { turns } = await getChatState(token);
    expect(turns.map((turn) => turn.question)).toEqual([
      "Who is Mamun?",
      "Really?",
    ]);
    const stored = JSON.stringify(await db.chatConversation.findMany());
    expect(stored).not.toContain(token);
    expect((await getChatState("someone else's")).turns).toEqual([]);
  });

  it("can be rated and deleted by its owner only", async () => {
    const token = await askAll("Who is Mamun?");
    const id = (await getChatState(token)).turns[0]?.id ?? "";
    await expect(rateAnswer("another", id, 1)).rejects.toThrow("gone");
    await expect(rateAnswer(undefined, id, 1)).rejects.toThrow("gone");
    await rateAnswer(token, id, -1);
    expect((await getChatState(token)).turns[0]?.rating).toBe(-1);
    await forgetConversation("another");
    expect((await getChatState(token)).turns).toHaveLength(1);
    await forgetConversation(token);
    expect(await db.chatTurn.count()).toBe(0);
  });

  it("is gone when its time is up", async () => {
    const token = await askAll("Who is Mamun?");
    await db.chatConversation.updateMany({ data: { expiresAt: new Date(0) } });
    expect((await getChatState(token)).turns).toEqual([]);
    expect(await runDailyJob()).toMatchObject({ removedConversations: 1 });
    expect(await db.chatConversation.count()).toBe(0);
  });
});

describe("limits", () => {
  it("stops one visitor after six questions a minute, and nobody else", async () => {
    for (let i = 0; i < 6; i += 1) await askAll("Again");
    await expect(askAll("Again")).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
    state.ip = "203.0.113.2";
    await expect(askAll("Me too")).resolves.toBeTruthy();
    // No address in the counters.
    const keys = (await db.rateLimit.findMany()).map((row) => row.key).join();
    expect(keys).not.toContain("203.0.113");
  });

  it("answers nobody once the day is used up, without asking the model", async () => {
    await askAll("One");
    await db.rateLimit.update({
      where: { key: "chat:everyone" },
      data: { count: 100_000 },
    });
    const mock = model();
    state.model = mock;
    await expect(askAll("Two")).rejects.toThrow("for today");
    expect(mock.doStreamCalls).toHaveLength(0);
  });

  it("says so without a key, and doesn't exist while it is off", async () => {
    state.model = null;
    await expect(askAll("Hi")).rejects.toMatchObject({ code: "UNAVAILABLE" });
    expect(await getChatState(undefined)).toEqual({
      available: false,
      turns: [],
    });
    state.enabled = false;
    await expect(askAll("Hi")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("the admin", () => {
  it("lists, filters and counts the questions", async () => {
    const token = await askAll("Who is Mamun?");
    await askAll("And his stack?", token);
    const id = (await getChatState(token)).turns[1]?.id ?? "";
    await rateAnswer(token, id, -1);

    expect((await list()).meta.total).toBe(2);
    expect((await list({ rating: "not-helpful" })).data[0]?.id).toBe(id);
    expect((await list({ outcome: "FAILED" })).meta.total).toBe(0);
    expect((await list({ searchTerm: "stack" })).meta.total).toBe(1);
    expect(await getAssistantStatus()).toMatchObject({
      vectors: true,
      waiting: 0,
      stopped: null,
      usage: {
        questions: 2,
        notHelpful: 1,
        failed: 0,
        inputTokens: 200,
        outputTokens: 20,
      },
    });
  });

  it("opens a conversation without its token, and deletes it with a record", async () => {
    await askAll("Who is Mamun?");
    const id = (await list()).data[0]?.conversationId ?? "";
    const conversation = await getConversation(id);
    expect(conversation?.turns[0]).toMatchObject({
      question: "Who is Mamun?",
      outcome: "ANSWERED",
      inputTokens: 100,
    });
    expect(JSON.stringify(conversation)).not.toContain("tokenHash");
    await deleteConversation(id);
    expect(await getConversation(id)).toBeNull();
    expect(
      await db.auditLog.count({
        where: { action: "assistant.conversation.delete", targetId: id },
      }),
    ).toBe(1);
    await expect(deleteConversation(id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
