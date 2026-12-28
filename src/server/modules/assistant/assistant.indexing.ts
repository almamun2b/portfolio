import "server-only";
import { createHash } from "node:crypto";
import type { Embedder } from "@/server/core/ai/models";
import { logger } from "@/server/core/logger";
import { transaction } from "@/server/core/transaction";
import { embedPassages } from "./assistant.embedding";
import { collectDocuments, type SourceDocument } from "./assistant.sources";
import * as knowledge from "./knowledge.repository";
import { getModels } from "../ai-models/ai-models.reader";
import { readAssistantEnabled } from "../settings/settings.model";
import { splitSections, type Passage } from "./split";

// Keeps the index equal to the published site. Every run compares everything,
// and only what differs costs anything, so it doesn't matter why it started or
// how many changes it missed.

/** Raise it when the way passages are cut or embedded changes: everything is then made anew. */
const VERSION = 1;

/** A run that dies loses its turn after this long. Renewed with every document. */
const LEASE_SECONDS = 120;
/** Changes keep coming in: the next one starts a run of its own. */
const MAX_ROUNDS = 5;

export interface SyncReport {
  documents: number;
  passages: number;
  /** Documents written, and removed, in this run. */
  changed: number;
  removed: number;
  /** Documents that could be searched by meaning, but aren't yet: the quota ran out. */
  waiting: number;
  /** Whether the database has pgvector. */
  vectors: boolean;
  /** What went wrong with the embeddings, for the admin. */
  problem?: string;
}

export type SyncOutcome =
  { status: "done"; report: SyncReport } | { status: "busy" };

const hashOf = (doc: SourceDocument, passages: Passage[]) =>
  createHash("sha256")
    .update(
      JSON.stringify([VERSION, doc.kind, doc.language, doc.title, passages]),
    )
    .digest("hex");

const messageOf = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).slice(0, 300);

async function run(embedder: Embedder | null): Promise<SyncReport> {
  const vectors = await knowledge.enableVectors();
  const documents = await collectDocuments();
  // The profile is always there. Without it something is wrong with the
  // reading, and "remove what is gone" would empty the index.
  if (!documents.length) throw new Error("No published content was found.");

  const before = new Map(
    (await knowledge.findDocuments()).map((doc) => [doc.id, doc]),
  );
  let embedWith = vectors ? embedder : null;
  const target = embedWith?.id ?? null;
  const report: SyncReport = {
    documents: documents.length,
    passages: 0,
    changed: 0,
    removed: 0,
    waiting: 0,
    vectors,
  };

  for (const doc of documents) {
    const passages = splitSections(doc.sections);
    report.passages += passages.length;
    const hash = hashOf(doc, passages);
    const old = before.get(doc.id);
    const sameText = old?.hash === hash;
    // Without a key now, vectors made earlier are still good.
    if (sameText && (!target || old.embeddedWith === target)) continue;

    let embeddings: number[][] | null = null;
    if (embedWith) {
      try {
        embeddings = await embedPassages(embedWith, passages);
      } catch (error) {
        // Most likely the free quota. The rest is written without vectors, and
        // the next run goes on from here.
        embedWith = null;
        report.problem = messageOf(error);
        logger.warn("assistant.embedding_failed", { reason: report.problem });
      }
    }
    if (target && !embeddings) report.waiting += 1;
    if (sameText && !embeddings) continue;
    await transaction((tx) =>
      knowledge.writeDocument(
        {
          ...doc,
          hash,
          embeddedWith: embeddings ? target : null,
          passages: passages.map((passage, i) => ({
            ...passage,
            embedding: embeddings?.[i],
          })),
        },
        tx,
      ),
    );
    report.changed += 1;
    await knowledge.extendLease(LEASE_SECONDS);
  }

  const current = new Set(documents.map((doc) => doc.id));
  const gone = [...before.keys()].filter((id) => !current.has(id));
  if (gone.length) report.removed = await knowledge.removeDocuments(gone);
  return report;
}

/**
 * Brings the index up to date. One run at a time, on however many servers: a
 * second one only leaves word that something changed, and the first goes round
 * again before it stops.
 */
export async function syncKnowledge(
  given?: Embedder | null,
): Promise<SyncOutcome> {
  const embedder = given === undefined ? (await getModels()).embedder : given;
  await knowledge.requestSync();
  if (!(await knowledge.takeLease(LEASE_SECONDS))) return { status: "busy" };
  try {
    let changed = 0;
    let removed = 0;
    for (let round = 1; ; round += 1) {
      const started = await knowledge.databaseNow();
      const report = await run(embedder);
      changed = report.changed += changed;
      removed = report.removed += removed;
      const settled = await knowledge.finishSync(started, { ...report });
      if (settled || round === MAX_ROUNDS) {
        if (!settled) await knowledge.releaseLease();
        const { passages, ...rest } = report;
        // The log hides every name that starts like "password".
        logger.info("assistant.synced", { ...rest, pieces: passages, round });
        return { status: "done", report };
      }
    }
  } catch (error) {
    await knowledge.releaseLease();
    throw error;
  }
}

/** Nothing is embedded, or paid for, while the assistant is off. Turning it on updates everything. */
export async function syncIfEnabled(): Promise<SyncOutcome | null> {
  return (await readAssistantEnabled()) ? syncKnowledge() : null;
}
