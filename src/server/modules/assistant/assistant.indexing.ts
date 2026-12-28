import "server-only";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { KnowledgeProgress, SyncStop } from "@/lib/assistant/admin";
import type { Embedder } from "@/server/core/ai/models";
import { logger } from "@/server/core/logger";
import { transaction } from "@/server/core/transaction";
import { embedPassages, stopOf } from "./assistant.embedding";
import { collectDocuments, type SourceDocument } from "./assistant.sources";
import * as knowledge from "./knowledge.repository";
import { getModels } from "../ai-models/ai-models.reader";
import { readAssistantEnabled } from "../settings/settings.model";
import { splitSections, type Passage } from "./split";

// Keeps the index equal to the published site. Every run compares everything,
// and only what differs costs anything, so it doesn't matter why it started or
// how many changes it missed.

/** Raise it when the way passages are cut changes: every document is then written anew. */
const VERSION = 1;

/** A run that dies loses its turn after this long. Renewed with every document. */
const LEASE_SECONDS = 120;
/** Changes keep coming in: the next one starts a run of its own. */
const MAX_ROUNDS = 5;
/** Passages per call. Google counts each of them, and the free quota of a minute is about a hundred. */
const BATCH = 20;
/** How often one call is tried when the quota of the minute is used up. */
const MAX_TRIES = 3;

export interface SyncReport extends KnowledgeProgress {
  /** Documents written, and removed, in this run. */
  changed: number;
  removed: number;
  /** Whether the database has pgvector. */
  vectors: boolean;
  /** Why something is left to do. */
  stopped?: SyncStop;
}

export type SyncOutcome =
  { status: "done"; report: SyncReport } | { status: "busy" };

export interface SyncLimits {
  /** Nothing new is begun after this long. */
  seconds: number;
  /** Whether to sit out the quota of a minute. Not while someone waits for the answer. */
  waits?: boolean;
}

interface Budget {
  until: number;
  waits: boolean;
}

interface Item {
  doc: SourceDocument;
  passages: Passage[];
  hash: string;
}

const hashOf = (doc: SourceDocument, passages: Passage[]) =>
  createHash("sha256")
    .update(
      JSON.stringify([VERSION, doc.kind, doc.language, doc.title, passages]),
    )
    .digest("hex");

/** What should be in the index. */
const collectItems = async (): Promise<Item[]> =>
  (await collectDocuments()).map((doc) => {
    const passages = splitSections(doc.sections);
    return { doc, passages, hash: hashOf(doc, passages) };
  });

/** What is in it. */
const readIndex = async () =>
  new Map((await knowledge.findDocuments()).map((doc) => [doc.id, doc]));

/** Without a key now, vectors made earlier are still good. */
const isDone = (
  { hash }: Item,
  old: knowledge.IndexedDocument | undefined,
  target: string | null,
) => old?.hash === hash && (!target || old.embeddedWith === target);

/** Compares the index with the published site, and changes nothing. */
export async function inspectKnowledge(
  embedder: Embedder | null,
): Promise<KnowledgeProgress & { gone: number }> {
  const [items, index, vectors] = await Promise.all([
    collectItems(),
    readIndex(),
    embedder ? knowledge.countVectors() : null,
  ]);
  const target = embedder?.id ?? null;
  const progress = {
    documents: items.length,
    waiting: 0,
    passages: 0,
    ready: 0,
  };
  for (const item of items) {
    const old = index.get(item.doc.id);
    index.delete(item.doc.id);
    progress.passages += item.passages.length;
    if (isDone(item, old, target)) progress.ready += item.passages.length;
    else {
      progress.waiting += 1;
      if (
        target &&
        old?.hash === item.hash &&
        old.embeddedWith === knowledge.partly(target)
      )
        progress.ready += vectors?.get(item.doc.id) ?? 0;
    }
  }
  return { ...progress, gone: index.size };
}

/** One call for vectors, again after a while if the quota of the minute is used up. */
async function embedBatch(
  embedder: Embedder,
  passages: Passage[],
  { until, waits }: Budget,
): Promise<{ vectors: number[][] } | { stopped: SyncStop }> {
  for (let tries = 1; ; tries += 1) {
    if (Date.now() >= until) return { stopped: { reason: "time" } };
    try {
      return { vectors: await embedPassages(embedder, passages) };
    } catch (error) {
      const stopped = stopOf(error);
      const { retryIn } = stopped;
      if (
        !waits ||
        !retryIn ||
        tries === MAX_TRIES ||
        Date.now() + retryIn * 1000 >= until
      ) {
        logger.warn("assistant.embedding_stopped", {
          reason: stopped.reason,
          retryIn,
          detail: stopped.message,
        });
        return { stopped };
      }
      await knowledge.extendLease(retryIn + LEASE_SECONDS);
      await sleep(retryIn * 1000);
    }
  }
}

/** The vectors of a document: those it already had, and new ones as far as the quota goes. */
async function embedItem(
  { doc, passages }: Item,
  old: knowledge.IndexedDocument | undefined,
  embedder: Embedder,
  budget: Budget | null,
) {
  const usable =
    old?.embeddedWith === embedder.id ||
    old?.embeddedWith === knowledge.partly(embedder.id);
  const known = usable
    ? await knowledge.findVectors(doc.id)
    : new Map<string, number[]>();
  const missing = passages.filter((p) => !known.has(knowledge.textOf(p)));
  let made = 0;
  let stopped: SyncStop | undefined;
  while (budget && made < missing.length) {
    const batch = missing.slice(made, made + BATCH);
    const result = await embedBatch(embedder, batch, budget);
    if ("stopped" in result) {
      stopped = result.stopped;
      break;
    }
    batch.forEach((passage, i) => {
      const vector = result.vectors[i];
      if (vector) known.set(knowledge.textOf(passage), vector);
    });
    made += batch.length;
    await knowledge.extendLease(LEASE_SECONDS);
  }
  const embeddings = passages.map((p) => known.get(knowledge.textOf(p)));
  return { embeddings, made, stopped };
}

async function run(
  embedder: Embedder | null,
  budget: Budget,
): Promise<SyncReport> {
  const vectors = await knowledge.enableVectors();
  const items = await collectItems();
  // The profile is always there. Without it something is wrong with the
  // reading, and "remove what is gone" would empty the index.
  if (!items.length) throw new Error("No published content was found.");

  const before = await readIndex();
  const embedWith = vectors ? embedder : null;
  const target = embedWith?.id ?? null;
  const report: SyncReport = {
    documents: items.length,
    waiting: 0,
    passages: 0,
    ready: 0,
    changed: 0,
    removed: 0,
    vectors,
  };

  for (const item of items) {
    const { doc, passages, hash } = item;
    const old = before.get(doc.id);
    report.passages += passages.length;
    if (isDone(item, old, target)) {
      report.ready += passages.length;
      continue;
    }
    // After a refusal the rest is written without new vectors: it is found by
    // its words, and the next run goes on from here.
    const { embeddings, made, stopped } = embedWith
      ? await embedItem(item, old, embedWith, report.stopped ? null : budget)
      : { embeddings: [], made: 0, stopped: undefined };
    if (stopped) report.stopped = stopped;
    const embedded = embeddings.filter(Boolean).length;
    const complete = !target || embedded === passages.length;
    report.ready += complete ? passages.length : embedded;
    if (!complete) report.waiting += 1;

    const sameText = old?.hash === hash;
    if (sameText && !made && !complete) continue;
    const some = target && embedded ? knowledge.partly(target) : null;
    const embeddedWith = complete ? target : some;
    await transaction((tx) =>
      knowledge.writeDocument(
        {
          ...doc,
          hash,
          embeddedWith,
          passages: passages.map((passage, i) => ({
            ...passage,
            embedding: embeddings[i],
          })),
        },
        tx,
      ),
    );
    if (complete || !sameText) report.changed += 1;
    await knowledge.extendLease(LEASE_SECONDS);
  }

  const current = new Set(items.map(({ doc }) => doc.id));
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
  { seconds, waits = true }: SyncLimits = { seconds: 45 },
): Promise<SyncOutcome> {
  const budget = { until: Date.now() + seconds * 1000, waits };
  const embedder = given === undefined ? (await getModels()).embedder : given;
  await knowledge.requestSync();
  if (!(await knowledge.takeLease(LEASE_SECONDS))) return { status: "busy" };
  try {
    let changed = 0;
    let removed = 0;
    for (let round = 1; ; round += 1) {
      const started = await knowledge.databaseNow();
      const report = await run(embedder, budget);
      changed = report.changed += changed;
      removed = report.removed += removed;
      const settled = await knowledge.finishSync(started, report);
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
export async function syncIfEnabled(
  limits?: SyncLimits,
): Promise<SyncOutcome | null> {
  return (await readAssistantEnabled())
    ? syncKnowledge(undefined, limits)
    : null;
}
