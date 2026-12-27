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
  /** The model behind its vectors; null when it has none. */
  embeddedWith: string | null;
}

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
  result: Prisma.InputJsonObject,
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

export interface NewDocument {
  id: string;
  kind: string;
  language: string | null;
  title: string;
  url: string;
  hash: string;
  embeddedWith: string | null;
  passages: (Passage & { embedding?: readonly number[] })[];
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

export async function countIndex(): Promise<{
  documents: number;
  passages: number;
  waiting: number;
}> {
  const [row] = await db.$queryRaw<
    { documents: number; passages: number; waiting: number }[]
  >`
    SELECT (SELECT count(*)::int FROM "assistant"."document") AS "documents",
           (SELECT count(*)::int FROM "assistant"."passage") AS "passages",
           (SELECT count(*)::int FROM "assistant"."document"
             WHERE "embedded_with" IS NULL) AS "waiting"`;
  return row ?? { documents: 0, passages: 0, waiting: 0 };
}
