import "server-only";
import { CACHE_TAGS } from "@/server/core/cache";
import { defer } from "@/server/core/defer";

/** What the index is made from. Every change to it already expires one of these. */
const CONTENT_TAGS: ReadonlySet<string> = new Set([
  CACHE_TAGS.PROJECTS,
  CACHE_TAGS.PROJECT_CATEGORIES,
  CACHE_TAGS.POSTS,
  // The profile and the links; also the switch that turns the assistant on.
  CACHE_TAGS.SETTINGS,
]);

/**
 * Called with the tags that a change expired, by the wrappers every Server
 * Action and Route Handler goes through. So a new kind of edit can't forget
 * the assistant, and no service has to know about it. Runs after the answer
 * is sent: saving never waits for an embedding model.
 */
export function refreshKnowledge(tags: readonly string[]): void {
  if (!tags.some((tag) => CONTENT_TAGS.has(tag))) return;
  defer("assistant.sync", async () => {
    // Loaded here, so that the other actions don't carry it along.
    const { syncIfEnabled } = await import("./assistant.indexing");
    await syncIfEnabled();
  });
}
