import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { ContentKind } from "@/generated/prisma/client";
import { CACHE_TAGS } from "@/server/core/cache";
import type { Tx } from "@/server/core/transaction";
import * as repo from "./slug-redirects.repository";

// Old addresses of projects and posts. The writes run inside the transaction
// that changes the content.

/** `slug` belongs to something again, so it no longer leads elsewhere. */
export async function claimSlug(
  tx: Tx,
  kind: ContentKind,
  slug: string,
): Promise<void> {
  await repo.removeFrom(kind, slug, tx);
}

/** Leads the old address, and every one before it, to the new. */
export async function moveSlug(
  tx: Tx,
  kind: ContentKind,
  { from, to, wasPublic }: { from: string; to: string; wasPublic: boolean },
): Promise<void> {
  if (from === to) return;
  await claimSlug(tx, kind, to);
  await repo.redirectAll(kind, from, to, tx);
  // Nobody can have a link to something that was never published.
  if (!wasPublic) return;
  await repo.save(kind, from, to, tx);
}

/** The content is gone, so its old addresses lead nowhere. */
export async function forgetSlug(
  tx: Tx,
  kind: ContentKind,
  slug: string,
): Promise<void> {
  await repo.removeTo(kind, slug, tx);
}

/** Where an old slug went; null for one that was never used. */
export async function getMovedSlug(
  kind: ContentKind,
  slug: string,
): Promise<string | null> {
  "use cache";
  cacheTag(kind === "PROJECT" ? CACHE_TAGS.PROJECTS : CACHE_TAGS.POSTS);
  cacheLife("days");
  const row = await repo.find(kind, slug);
  return row?.to ?? null;
}
