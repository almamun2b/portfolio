import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import type { Passage } from "./split";

// The assistant's index, in the Postgres schema `assistant`. SQL, because
// Prisma knows neither vectors nor text search ranking (see the migration
// add_assistant). Every value goes in as a parameter.

export interface IndexedDocument {
  id: string;
  hash: string;
  /** The model behind its vectors, or `partly()` it; null when it has none. */
  embeddedWith: string | null;
}

/** Noted for a document of which only some passages have their vector yet. */
export const partly = (model: string) => `partly:${model}`;

/** Two passages that say the same have the same vector. */
export const textOf = (passage: Pick<Passage, "heading" | "content">) =>
  `${passage.heading}\n${passage.content}`;

export interface SyncState {
  running: boolean;
  finishedAt: Date | null;
  result: unknown;
}

const vector = (values: readonly number[]) => `[${values.join(",")}]`;

// ---- whose turn it is ------------------------------------------------------

/** Lets pgvector be used if this database has it. */
export async function enableVectors(): Promise<boolean> {
  const [row] = await db.$queryRaw<{ enabled: boolean }[]>`
    SELECT "assistant"."enable_vectors"() AS "enabled"`;
  return row?.enabled ?? false;
}

/** Whether passages have a place for a vector. */
export async function hasVectors(): Promise<boolean> {
  const [row] = await db.$queryRaw<{ found: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'assistant' AND table_name = 'passage'
        AND column_name = 'embedding') AS "found"`;
  return row?.found ?? false;
}

/** Notes that the content changed, so an update that is running now goes round once more. */
export const requestSync = () =>
  db.$executeRaw`UPDATE "assistant"."sync" SET "requested_at" = clock_timestamp()`;

/** Takes the turn for a while, or says that someone else has it. */
export async function takeLease(seconds: number): Promise<boolean> {
  return (
    (await db.$executeRaw`
      UPDATE "assistant"."sync"
      SET "lease_until" = clock_timestamp() + make_interval(secs => ${seconds})
      WHERE "lease_until" IS NULL OR "lease_until" < clock_timestamp()`) > 0
  );
}

export const extendLease = (seconds: number) =>
  db.$executeRaw`
    UPDATE "assistant"."sync"
    SET "lease_until" = clock_timestamp() + make_interval(secs => ${seconds})`;

/** As text: a Date drops the microseconds, and `finishSync` compares with them. */
export async function databaseNow(): Promise<string> {
  const [row] = await db.$queryRaw<{ now: string }[]>`
    SELECT clock_timestamp()::text AS "now"`;
  if (!row) throw new Error("unreachable: SELECT always gives a row");
  return row.now;
}

/** Ends the turn, unless something changed since `started`: then false, and the work goes on. */
export async function finishSync(
  started: string,
  result: object,
): Promise<boolean> {
  return (
    (await db.$executeRaw`
      UPDATE "assistant"."sync"
      SET "lease_until" = NULL,
          "finished_at" = clock_timestamp(),
          "result" = ${JSON.stringify(result)}::jsonb
      WHERE "requested_at" IS NULL OR "requested_at" <= ${started}::timestamptz`) >
    0
  );
}

export const releaseLease = () =>
  db.$executeRaw`UPDATE "assistant"."sync" SET "lease_until" = NULL`;

export async function readSync(): Promise<SyncState> {
  const [row] = await db.$queryRaw<SyncState[]>`
    SELECT coalesce("lease_until" > clock_timestamp(), false) AS "running",
           "finished_at" AS "finishedAt", "result"
    FROM "assistant"."sync"`;
  return row ?? { running: false, finishedAt: null, result: null };
}

// ---- writing ---------------------------------------------------------------

export const findDocuments = () =>
  db.$queryRaw<IndexedDocument[]>`
    SELECT "id", "content_hash" AS "hash", "embedded_with" AS "embeddedWith"
    FROM "assistant"."document"`;

/** The vectors a document has, by the text they were made from. */
export async function findVectors(
  documentId: string,
): Promise<Map<string, number[]>> {
  const rows = await db.$queryRaw<
    { heading: string; content: string; embedding: string }[]
  >`
    SELECT "heading", "content", "embedding"::text AS "embedding"
    FROM "assistant"."passage"
    WHERE "document_id" = ${documentId} AND "embedding" IS NOT NULL`;
  return new Map(
    rows.map((row) => [textOf(row), JSON.parse(row.embedding) as number[]]),
  );
}

/** How many passages of each document have a vector. Only where there is pgvector. */
export async function countVectors(): Promise<Map<string, number>> {
  const rows = await db.$queryRaw<{ id: string; found: number }[]>`
    SELECT "document_id" AS "id", count("embedding")::int AS "found"
    FROM "assistant"."passage" GROUP BY "document_id"`;
  return new Map(rows.map(({ id, found }) => [id, found]));
}

export interface NewDocument {
  id: string;
  kind: string;
  language: string | null;
  title: string;
  url: string;
  hash: string;
  embeddedWith: string | null;
  passages: (Passage & { embedding?: readonly number[] | undefined })[];
}

/** Replaces a document with all its passages. In one transaction, so a search never sees half of it. */
export async function writeDocument(doc: NewDocument, tx: Tx): Promise<void> {
  await tx.$executeRaw`
    INSERT INTO "assistant"."document"
      ("id", "kind", "language", "title", "url", "content_hash", "embedded_with", "updated_at")
    VALUES (${doc.id}, ${doc.kind}, ${doc.language}, ${doc.title}, ${doc.url},
            ${doc.hash}, ${doc.embeddedWith}, now())
    ON CONFLICT ("id") DO UPDATE SET
      "kind" = EXCLUDED."kind", "language" = EXCLUDED."language",
      "title" = EXCLUDED."title", "url" = EXCLUDED."url",
      "content_hash" = EXCLUDED."content_hash",
      "embedded_with" = EXCLUDED."embedded_with", "updated_at" = now()`;
  await tx.$executeRaw`
    DELETE FROM "assistant"."passage" WHERE "document_id" = ${doc.id}`;
  const rows = JSON.stringify(
    doc.passages.map((passage, position) => ({
      position,
      heading: passage.heading,
      url: passage.url,
      content: passage.content,
      embedding: passage.embedding && vector(passage.embedding),
    })),
  );
  // Without pgvector the table has no such column.
  const [column, value] = doc.embeddedWith
    ? [Prisma.sql`, "embedding"`, Prisma.sql`, p."embedding"::vector`]
    : [Prisma.empty, Prisma.empty];
  await tx.$executeRaw`
    INSERT INTO "assistant"."passage"
      ("document_id", "kind", "position", "heading", "url", "content"${column})
    SELECT ${doc.id}, ${doc.kind}, p."position", p."heading", p."url", p."content"${value}
    FROM jsonb_to_recordset(${rows}::jsonb)
      AS p("position" int, "heading" text, "url" text, "content" text, "embedding" text)`;
}

export const removeDocuments = (ids: string[]) =>
  db.$executeRaw`DELETE FROM "assistant"."document" WHERE "id" = ANY(${ids})`;

// ---- searching -------------------------------------------------------------

export interface FoundPassage {
  id: string;
  documentId: string;
  heading: string;
  url: string;
  content: string;
}

export interface SearchQuery {
  kind: "fact" | "post";
  /** Its words are looked up; more than one language may be in it. */
  words: string;
  /** With the model that made it: vectors of two models can't be compared. */
  meaning: { vector: number[]; model: string } | null;
  /** A post with a copy in this language is found in that copy only. */
  language: "en" | "bn";
  limit: number;
}

/** How deep each of the two searches looks before they are put together. */
const DEPTH = 40;

/**
 * Hybrid search. By meaning finds "is he free for a job" under "Available for
 * work"; by words finds names and versions, which mean nothing to a vector.
 * Their scores can't be compared, so their ranks are added up instead
 * (reciprocal rank fusion, with the usual 60).
 *
 * PostgreSQL ranks matches without asking how rare a word is, and has no list
 * of small words for Bengali. So each word is looked up by itself and weighed
 * by how few passages have it.
 */
export function searchPassages({
  kind,
  words,
  meaning,
  language,
  limit,
}: SearchQuery): Promise<FoundPassage[]> {
  // Written out, not a parameter: only then can the index of that kind be used.
  const ofKind =
    kind === "fact"
      ? Prisma.sql`p."kind" = 'fact'`
      : Prisma.sql`p."kind" = 'post'`;
  const nearest = meaning
    ? Prisma.sql`
        SELECT p."id", p."document_id",
               p."embedding" <=> ${vector(meaning.vector)}::vector AS "distance"
        FROM "assistant"."passage" p
        WHERE ${ofKind} AND p."embedding" IS NOT NULL
        ORDER BY "distance" LIMIT ${DEPTH}`
    : Prisma.sql`SELECT NULL::bigint AS "id", NULL::text AS "document_id", NULL::float8 AS "distance" WHERE false`;
  return db.$queryRaw<FoundPassage[]>`
    WITH "readable" AS MATERIALIZED (
      SELECT d."id", d."embedded_with" FROM "assistant"."document" d
      WHERE d."kind" = ${kind}
        AND (d."language" IS NULL OR d."language" = ${language} OR NOT EXISTS (
          SELECT 1 FROM "assistant"."document" copy
          WHERE copy."kind" = 'post' AND copy."language" = ${language}
            AND split_part(copy."id", ':', 2) = split_part(d."id", ':', 2)))
    ),
    "nearest" AS MATERIALIZED (${nearest}),
    "by_meaning" AS (
      SELECT n."id", row_number() OVER (ORDER BY n."distance") AS "rank"
      FROM "nearest" n JOIN "readable" d ON d."id" = n."document_id"
      WHERE d."embedded_with" = ANY(${meaning ? [meaning.model, partly(meaning.model)] : []})
    ),
    "terms" AS MATERIALIZED (
      SELECT plainto_tsquery('simple', t."lexeme") AS "query"
      FROM unnest(to_tsvector('english', ${words})) t
    ),
    "matches" AS MATERIALIZED (
      SELECT p."id", t."query", ts_rank(p."words", t."query") AS "score",
             count(*) OVER (PARTITION BY t."query") AS "having"
      FROM "terms" t
      JOIN "assistant"."passage" p ON ${ofKind} AND p."words" @@ t."query"
      JOIN "readable" d ON d."id" = p."document_id"
    ),
    "by_words" AS (
      SELECT m."id", row_number() OVER (
        ORDER BY sum(m."score" * ln(1 + (
          SELECT count(*) FROM "assistant"."passage" p WHERE ${ofKind}
        )::float8 / m."having")) DESC, m."id") AS "rank"
      FROM "matches" m GROUP BY m."id"
      ORDER BY "rank" LIMIT ${DEPTH}
    ),
    "merged" AS (
      SELECT "id", sum(1.0 / (60 + "rank")) AS "score"
      FROM (SELECT * FROM "by_meaning" UNION ALL SELECT * FROM "by_words") both_ranks
      GROUP BY "id" ORDER BY "score" DESC, "id" LIMIT ${limit}
    )
    SELECT p."id"::text AS "id", p."document_id" AS "documentId",
           p."heading", p."url", p."content"
    FROM "merged" m JOIN "assistant"."passage" p ON p."id" = m."id"
    ORDER BY m."score" DESC, p."id"`;
}

/** The first passage of each of these documents, in the order asked for. */
export const findPinned = (ids: string[]) =>
  db.$queryRaw<FoundPassage[]>`
    SELECT p."id"::text AS "id", p."document_id" AS "documentId",
           p."heading", p."url", p."content"
    FROM "assistant"."passage" p
    WHERE p."document_id" = ANY(${ids}) AND p."position" = 0
    ORDER BY array_position(${ids}, p."document_id")`;
