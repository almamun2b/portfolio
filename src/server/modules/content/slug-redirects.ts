import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { ContentKind, Prisma } from "@/generated/prisma/client";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";

// Old addresses of projects and posts. The writes run inside the transaction
// that changes the content.

/** `slug` belongs to something again, so it no longer leads elsewhere. */
export async function claimSlug(
  tx: Prisma.TransactionClient,
  kind: ContentKind,
  slug: string,
): Promise<void> {
  await tx.slugRedirect.deleteMany({ where: { kind, from: slug } });
}

/** Leads the old address, and every one before it, to the new. */
export async function moveSlug(
  tx: Prisma.TransactionClient,
  kind: ContentKind,
  { from, to, wasPublic }: { from: string; to: string; wasPublic: boolean },
): Promise<void> {
  if (from === to) return;
  await claimSlug(tx, kind, to);
  await tx.slugRedirect.updateMany({
    where: { kind, to: from },
    data: { to },
  });
  // Nobody can have a link to something that was never published.
  if (!wasPublic) return;
  await tx.slugRedirect.upsert({
    where: { kind_from: { kind, from } },
    create: { kind, from, to },
    update: { to },
  });
}

/** The content is gone, so its old addresses lead nowhere. */
export async function forgetSlug(
  tx: Prisma.TransactionClient,
  kind: ContentKind,
  slug: string,
): Promise<void> {
  await tx.slugRedirect.deleteMany({ where: { kind, to: slug } });
}

/** Where an old slug went; null for one that was never used. */
export async function getMovedSlug(
  kind: ContentKind,
  slug: string,
): Promise<string | null> {
  "use cache";
  cacheTag(kind === "PROJECT" ? CACHE_TAGS.PROJECTS : CACHE_TAGS.POSTS);
  cacheLife("days");
  const row = await db.slugRedirect.findUnique({
    where: { kind_from: { kind, from: slug } },
    select: { to: true },
  });
  return row?.to ?? null;
}
