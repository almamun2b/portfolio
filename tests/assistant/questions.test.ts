import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/core/db";
import { syncKnowledge } from "@/server/modules/assistant/assistant.indexing";
import { searchKnowledge } from "@/server/modules/assistant/assistant.search";
import { publishPosts } from "./publish-posts";
import { nameOf, QUESTIONS } from "./questions";

// The exam's search half, on the site's real projects and posts. Words only:
// the harder case, and the one every site without a key or pgvector has. With
// real vectors it can only find more; `pnpm assistant:eval` measures that.

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  await publishPosts();
  await syncKnowledge(null);
}, 60_000);
afterAll(() => db.$disconnect());

describe("the search finds a page with the answer, by words alone", () => {
  it.each(
    QUESTIONS.flatMap(({ question, words = question, finds }) =>
      finds ? [{ question, words, finds }] : [],
    ),
  )("$question", async ({ question, words, finds }) => {
    const found = await searchKnowledge(null, {
      standalone: question,
      words: words === question ? question : `${question} ${words}`,
    });
    const names = found.map((source) => nameOf(source.documentId));
    expect(names.filter((name) => finds.includes(name))).not.toEqual([]);
  });
});
