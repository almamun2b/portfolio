import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/core/db";
import {
  inspectKnowledge,
  syncKnowledge,
  syncIfEnabled,
  type SyncReport,
} from "@/server/modules/assistant/assistant.indexing";
import * as knowledge from "@/server/modules/assistant/knowledge.repository";
import { fakeEmbedder, quotaError } from "./fake-embedder";
import { vectorOf } from "./vector-of";

const sync = async (embedder?: ReturnType<typeof fakeEmbedder>["embedder"]) => {
  const outcome = await syncKnowledge(embedder ?? null);
  if (outcome.status !== "done") throw new Error("Someone else is syncing.");
  return outcome.report;
};
const ids = async () =>
  (await knowledge.findDocuments()).map((doc) => doc.id).sort();
const post = (slug: string, status: "PUBLISHED" | "DRAFT", body: string) =>
  db.post.create({
    data: {
      slug,
      status,
      title: `About ${slug}`,
      excerpt: "Short.",
      body,
      bodyText: body,
    },
  });

beforeAll(() => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterAll(() => db.$disconnect());

describe("syncKnowledge", () => {
  let first: SyncReport;

  it("indexes the published site by words when there is no key", async () => {
    first = await sync();
    expect(first).toMatchObject({ vectors: true, waiting: 0, removed: 0 });
    expect(first.changed).toBe(first.documents);
    const all = await ids();
    for (const id of ["profile", "contact", "experience", "project:team-hub"])
      expect(all).toContain(id);
  });

  it("does nothing when nothing changed", async () => {
    expect(await sync()).toMatchObject({ changed: 0, removed: 0 });
  });

  it("adds the vectors once there is a key, and pays for them once", async () => {
    const fake = fakeEmbedder();
    expect((await sync(fake.embedder)).changed).toBe(first.documents);
    expect(fake.seen).toHaveLength(first.passages);
    expect(fake.seen[0]).toMatch(/^title: About .* \| text: Name: /);
    await sync(fake.embedder);
    expect(fake.seen).toHaveLength(first.passages);
  });

  it("keeps the vectors while the key is away", async () => {
    expect((await sync()).changed).toBe(0);
    expect(await inspectKnowledge(null)).toMatchObject({ waiting: 0, gone: 0 });
  });

  it("embeds only the project that changed", async () => {
    const fake = fakeEmbedder();
    await db.project.update({
      where: { slug: "team-hub" },
      data: { summary: "A workspace for lighthouse keepers." },
    });
    // The project itself; the list of all projects shows only taglines.
    expect(await sync(fake.embedder)).toMatchObject({ changed: 1 });
    expect(fake.seen.join()).toContain("lighthouse keepers");
  });

  it("indexes published posts and never a draft", async () => {
    const { embedder } = fakeEmbedder();
    await post(
      "lamps",
      "PUBLISHED",
      "<h2>Oil or light bulbs</h2><p>Bulbs.</p>",
    );
    await post("secret", "DRAFT", "<p>Not for anyone.</p>");
    await sync(embedder);
    expect(await ids()).toContain("post:lamps:en");
    const rows = await db.$queryRaw<{ url: string; content: string }[]>`
      SELECT "url", "content" FROM "assistant"."passage" WHERE "kind" = 'post' ORDER BY "position"`;
    expect(rows.map((row) => row.url)).toEqual([
      "/blog/lamps",
      "/blog/lamps#oil-or-light-bulbs",
    ]);
    const [{ found } = { found: -1 }] = await db.$queryRaw<{ found: number }[]>`
      SELECT count(*)::int AS "found" FROM "assistant"."passage"
      WHERE "content" ILIKE '%Not for anyone%' OR "content" ILIKE '%secret%'`;
    expect(found).toBe(0);
  });

  it("forgets what is unpublished or deleted", async () => {
    await db.post.update({
      where: { slug_language: { slug: "lamps", language: "EN" } },
      data: { status: "DRAFT" },
    });
    await db.project.delete({ where: { slug: "team-hub" } });
    expect((await sync()).removed).toBeGreaterThanOrEqual(2);
    const all = await ids();
    expect(all).not.toContain("post:lamps:en");
    expect(all).not.toContain("project:team-hub");
  });

  it("goes on where the quota of the day ran out", async () => {
    const small = fakeEmbedder("other@768", 20);
    const short = await sync(small.embedder);
    expect(short.stopped?.reason).toBe("day");
    expect(short.waiting).toBeGreaterThan(0);
    // One refusal is enough: it isn't asked again for every document.
    expect(small.state.refused).toBe(1);
    expect(await inspectKnowledge(small.embedder)).toMatchObject({
      waiting: short.waiting,
      ready: short.ready,
    });
    // The old vectors are of another model: useless, but the words still work.
    const rest = fakeEmbedder("other@768");
    expect(await sync(rest.embedder)).toMatchObject({
      waiting: 0,
      changed: short.waiting,
    });
    // What was paid for is kept.
    expect(rest.seen).toHaveLength(short.passages - short.ready);
  });

  it("keeps the finished part of a long article", async () => {
    const body = Array.from(
      { length: 45 },
      (_, i) =>
        `<h2>Part ${String(i)}</h2><p>${`Lamp ${String(i)}. `.repeat(100)}</p>`,
    ).join("");
    await post("long", "PUBLISHED", body);
    // The article and the list of all articles: the first two calls go through.
    const small = fakeEmbedder("other@768", 25);
    const short = await sync(small.embedder);
    expect(short.stopped?.reason).toBe("day");
    expect(small.seen.length).toBeGreaterThanOrEqual(20);
    // It can be found by the part that is done.
    const found = await knowledge.searchPassages({
      kind: "post",
      words: "",
      meaning: { vector: vectorOf("Lamp 3."), model: "other@768" },
      language: "en",
      limit: 5,
    });
    expect(found[0]?.url).toContain("/blog/long");
    const rest = fakeEmbedder("other@768");
    expect(await sync(rest.embedder)).toMatchObject({ waiting: 0 });
    expect(rest.seen.length + small.seen.length).toBeGreaterThan(45);
    expect(new Set([...rest.seen, ...small.seen]).size).toBe(
      rest.seen.length + small.seen.length,
    );
    // Another part later on costs only that part.
    const again = fakeEmbedder("other@768");
    await db.post.updateMany({
      where: { slug: "long" },
      data: { body: `${body}<h2>The end</h2><p>${"Dark. ".repeat(150)}</p>` },
    });
    await sync(again.embedder);
    expect(again.seen.length).toBeLessThanOrEqual(2);
    // The article and, with no other one left, the list of articles.
    await db.post.deleteMany({ where: { slug: "long" } });
    expect(await inspectKnowledge(again.embedder)).toMatchObject({ gone: 2 });
    await sync(again.embedder);
  });

  it("sits out the quota of a minute, unless someone waits for the answer", async () => {
    await db.$executeRaw`UPDATE "assistant"."document" SET "embedded_with" = NULL`;
    await db.$executeRaw`UPDATE "assistant"."passage" SET "embedding" = NULL`;
    const busy = fakeEmbedder("other@768", 10, quotaError("Minute"));
    const outcome = await syncKnowledge(busy.embedder, {
      seconds: 20,
      waits: false,
    });
    expect(outcome).toMatchObject({
      report: { stopped: { reason: "minute", retryIn: 2 } },
    });
    expect(busy.state.refused).toBe(1);
    setTimeout(() => (busy.state.quota = Infinity), 1000);
    expect(await sync(busy.embedder)).toMatchObject({ waiting: 0 });
    expect(busy.state.refused).toBe(2);
  });

  it("stops when its time is up, and says so", async () => {
    await db.$executeRaw`UPDATE "assistant"."document" SET "embedded_with" = NULL`;
    const { embedder, seen } = fakeEmbedder("other@768");
    expect(await syncKnowledge(embedder, { seconds: 0 })).toMatchObject({
      report: { stopped: { reason: "time" } },
    });
    expect(seen).toHaveLength(0);
    await sync(embedder);
  });

  it("lets one run at a time work, and that one sees every change", async () => {
    expect(await knowledge.takeLease(60)).toBe(true);
    const started = await knowledge.databaseNow();
    expect(await syncKnowledge(null)).toEqual({ status: "busy" });
    // The run that has the turn must go round again.
    expect(await knowledge.finishSync(started, {})).toBe(false);
    expect(await knowledge.finishSync(await knowledge.databaseNow(), {})).toBe(
      true,
    );
    expect((await knowledge.readSync()).running).toBe(false);
  });

  it("gives its turn back when it fails", async () => {
    const broken = vi
      .spyOn(knowledge, "findDocuments")
      .mockRejectedValueOnce(new Error("down"));
    await expect(syncKnowledge(null)).rejects.toThrow("down");
    broken.mockRestore();
    expect((await syncKnowledge(null)).status).toBe("done");
  });

  it("does nothing while the assistant is off", async () => {
    expect(await syncIfEnabled()).toBeNull();
  });

  it("works in a database without pgvector", async () => {
    const [real] = await db.$queryRaw<{ source: string }[]>`
      SELECT pg_get_functiondef('assistant.enable_vectors'::regproc) AS "source"`;
    await db.$executeRaw`ALTER TABLE "assistant"."passage" DROP COLUMN "embedding"`;
    await db.$executeRaw`DELETE FROM "assistant"."document"`;
    await db.$executeRaw`CREATE OR REPLACE FUNCTION "assistant"."enable_vectors"() RETURNS BOOLEAN LANGUAGE sql AS 'SELECT false'`;
    const fake = fakeEmbedder();
    const report = await sync(fake.embedder);
    expect(report).toMatchObject({ vectors: false, waiting: 0 });
    expect(report.changed).toBe(report.documents);
    expect(fake.seen).toHaveLength(0);

    // pgvector arrives later: the next run finds it.
    await db.$executeRawUnsafe(real?.source ?? "");
    expect(await sync(fake.embedder)).toMatchObject({
      vectors: true,
      waiting: 0,
      changed: report.documents,
    });
  });
});
