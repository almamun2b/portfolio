import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/core/db";
import { syncKnowledge } from "@/server/modules/assistant/assistant.indexing";
import { searchKnowledge } from "@/server/modules/assistant/assistant.search";
import { fakeEmbedder } from "./fake-embedder";

const { embedder } = fakeEmbedder("search@768");

const find = async (question: string, words = question, by = true) =>
  searchKnowledge(by ? embedder : null, { standalone: question, words });
const urls = async (...args: Parameters<typeof find>) =>
  (await find(...args)).map((source) => source.url);

const copy = (language: "EN" | "BN", title: string, text: string) => ({
  slug: "tea",
  language,
  title,
  excerpt: text,
  body: `<h2>${title}</h2><p>${text}</p>`,
  bodyText: text,
  status: "PUBLISHED" as const,
});

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  await db.post.createMany({
    data: [
      copy("EN", "Brewing tea", "Boil water, then add zanzibar leaves."),
      copy("BN", "চা বানানো", "পানি ফুটিয়ে চা পাতা দিন, zanzibar থেকে আনা।"),
      {
        ...copy("BN", "শুধু বাংলায়", "এখানে quokka নিয়ে লেখা।"),
        slug: "only-bengali",
      },
    ],
  });
  await syncKnowledge(embedder);
});
afterAll(async () => {
  await db.post.deleteMany({
    where: { slug: { in: ["tea", "only-bengali"] } },
  });
  await db.$disconnect();
});

describe("searchKnowledge", () => {
  it("numbers the passages, with the profile and the contact details first", async () => {
    const found = await find("anything");
    expect(found.map((source) => source.n)).toEqual(found.map((_, i) => i + 1));
    expect(found.slice(0, 2).map((source) => source.documentId)).toEqual([
      "profile",
      "contact",
    ]);
    expect(new Set(found.map((source) => source.id)).size).toBe(found.length);
  });

  it.each([true, false])(
    "finds a project by a name in it (vectors: %s)",
    async (vectors) => {
      expect(
        await urls("Which project uses Turborepo?", undefined, vectors),
      ).toContain("/projects/team-hub");
    },
  );

  it("counts a rare word for more than common ones", async () => {
    const found = await find(
      "projects with React and TypeScript for the web with Turborepo",
      undefined,
      false,
    );
    const facts = found.filter((s) => s.kind === "fact").slice(2);
    expect(facts[0]?.documentId).toBe("project:team-hub");
  });

  it("answers from the copy in the visitor's language", async () => {
    expect(await urls("zanzibar")).toContain("/blog/tea#brewing-tea");
    expect(await urls("zanzibar")).not.toContain("/bn/blog/tea");
    const bengali = await urls("zanzibar চা");
    expect(bengali).toContain("/bn/blog/tea");
    expect(bengali.filter((url) => url.startsWith("/blog/"))).toEqual([]);
  });

  it("still finds a post that exists in the other language only", async () => {
    expect(await urls("quokka")).toContain("/bn/blog/only-bengali");
  });

  it("finds nothing by vectors of another model", async () => {
    const other = { ...embedder, id: "other@768" };
    const found = await searchKnowledge(other, {
      standalone: "Turborepo",
      words: "xyzzy",
    });
    expect(found).toHaveLength(2);
  });

  it("goes on with the words when the embedding model is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const down = fakeEmbedder("search@768", 0).embedder;
    const found = await searchKnowledge(down, {
      standalone: "Turborepo",
      words: "Turborepo",
    });
    expect(found.map((source) => source.url)).toContain("/projects/team-hub");
  });

  it("takes any question as plain words", async () => {
    for (const odd of [
      "",
      "' OR 1=1; --",
      "a & b | !c <-> :*",
      "\\",
      "???",
      "C:\\x\\y",
    ])
      expect(await find(odd)).not.toHaveLength(0);
  });
});
