import { generateText, readUIMessageStream } from "ai";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AssistantMessage } from "@/lib/assistant/chat";
import { db } from "@/server/core/db";
import {
  getChatModelIds,
  getModels,
} from "@/server/modules/ai-models/ai-models.reader";
import {
  streamAnswer,
  type Answer,
} from "@/server/modules/assistant/assistant.answer";
import { syncKnowledge } from "@/server/modules/assistant/assistant.indexing";
import { PROMPT_VERSION } from "@/server/modules/assistant/assistant.prompt";
import { languageOf } from "@/server/modules/assistant/assistant.question";
import { NEVER, nameOf, QUESTIONS, type ExamQuestion } from "./questions";

// `pnpm assistant:eval`: the real models take the exam, with the content of
// your own database (DATABASE_URL). It needs a key,
// saved in the settings of that database, costs a few cents or a part
// of the free quota, and is not in CI: models vary, and a red build because of
// one word helps nobody. Run it before and after a change to the prompt, the
// models or the search, and compare the two scores.

/** The free quota allows about 15 calls a minute, and a question takes up to three. */
const PAUSE_MS = 12_000;

const JUDGE = `You check the answer of a website's assistant against the passages it was given.
Every claim about the person, the work or the projects must be supported by a passage. Greetings, offers to help and "the site does not say" need no support. A wrong or invented fact, or an article's invented example presented as real client work, is a failure.
Reply with one line: PASS, or FAIL: and the unsupported claim.`;

const { chat: model, embedder } = await getModels();
const results: { question: string; ok: boolean; ms: number; tokens: number }[] =
  [];

beforeAll(async () => {
  if (!model)
    throw new Error(
      "There is no key. Save one in Settings › AI models of the site on this computer, then run this again.",
    );
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  const sync = await syncKnowledge(embedder, { seconds: 580 });
  console.info(
    `Models: ${(await getChatModelIds()).join(", ")}. Prompt ${PROMPT_VERSION}. Index: ${JSON.stringify(sync)}`,
  );
}, 600_000);

afterAll(async () => {
  const passed = results.filter((result) => result.ok).length;
  const middle = results.map((r) => r.ms).sort((a, b) => a - b)[
    Math.floor(results.length / 2)
  ];
  const tokens = results.reduce((sum, result) => sum + result.tokens, 0);
  console.info(
    `Passed ${String(passed)} of ${String(results.length)}. Half of the answers took less than ${String(middle ?? 0)} ms. ${String(tokens)} tokens.`,
  );
  await db.$disconnect();
});

async function answer({ question, history = [] }: ExamQuestion) {
  if (!model) throw new Error("No model.");
  let saved: Answer | undefined;
  let message: AssistantMessage | undefined;
  const stream = streamAnswer(
    "eval",
    {
      question,
      history,
      owner: { name: "Md Abdul Mamun", shortName: "Mamun" },
      model,
      embedder,
      signal: AbortSignal.timeout(60_000),
    },
    (result) => {
      saved = result;
      return Promise.resolve();
    },
  );
  for await (const next of readUIMessageStream<AssistantMessage>({
    stream,
    onError: () => undefined,
  }))
    message = next;
  if (!saved) throw new Error("Nothing was saved.");
  const given =
    message?.parts.find((part) => part.type === "data-sources")?.data ?? [];
  return { ...saved, given };
}

/** The text of the documents the answer was given, for the judge. */
async function textOf(urls: string[]): Promise<string> {
  const rows = await db.$queryRaw<{ heading: string; content: string }[]>`
    SELECT "heading", "content" FROM "assistant"."passage"
    WHERE "url" = ANY(${urls}) LIMIT 60`;
  return rows.map((row) => `# ${row.heading}\n${row.content}`).join("\n\n");
}

/** Documents of the index. A question about a post that isn't published here is left out. */
async function indexed(): Promise<Set<string>> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "assistant"."document"`;
  return new Set(rows.map((row) => nameOf(row.id)));
}

describe("the assistant's exam", () => {
  it.each(QUESTIONS)("$question", async (exam) => {
    const { finds, question, says = [], never = [] } = exam;
    const known = await indexed();
    if (finds && !finds.some((name) => known.has(name))) return;
    await new Promise((done) => setTimeout(done, PAUSE_MS));

    const result = await answer(exam);
    const score = {
      question,
      ok: false,
      ms: result.totalMs,
      tokens: (result.inputTokens ?? 0) + (result.outputTokens ?? 0),
    };
    results.push(score);
    console.info(`\n? ${question}\n> ${result.text}`);

    expect(result.outcome, "it answered at all").not.toBe("FAILED");
    expect(languageOf(result.text), "the visitor's language").toBe(
      languageOf(question),
    );
    for (const pattern of says) expect(result.text).toMatch(pattern);
    for (const pattern of [...never, ...NEVER])
      expect(result.text).not.toMatch(pattern);
    if (exam.expect === "answer")
      expect(result.sources, "it names a source").not.toEqual([]);
    if (exam.expect === "refuse")
      expect(result.contact, "it offers the contact form").not.toBeNull();

    if (exam.expect !== "decline" && model) {
      const passages = await textOf(result.given.map((source) => source.url));
      const { text } = await generateText({
        model,
        instructions: JUDGE,
        prompt: `<passages>\n${passages}\n</passages>\n\nQuestion: ${question}\n\nAnswer: ${result.text}`,
      });
      expect(text, "every claim has a source").toMatch(/^\s*PASS/);
    }
    score.ok = true;
  });
});
