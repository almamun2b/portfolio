import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { MediaDTO } from "@/lib/dto";
import { isOwnImage } from "@/lib/media/own-image";

export const mediaSelect = {
  id: true,
  kind: true,
  name: true,
  alt: true,
  url: true,
  mimeType: true,
  size: true,
  width: true,
  height: true,
  duration: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MediaAssetSelect;

type MediaRow = Prisma.MediaAssetGetPayload<{ select: typeof mediaSelect }>;

export function toMediaDTO(row: MediaRow): MediaDTO {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    alt: row.alt,
    url: row.url,
    optimizable: isOwnImage(row.url),
    mimeType: row.mimeType,
    size: row.size,
    width: row.width,
    height: row.height,
    duration: row.duration,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Rows that show the file at `url`: a post's cover or text, or a project's screenshots. */
export const usedInPosts = (url: string) =>
  ({
    OR: [{ coverUrl: url }, { body: { contains: url } }],
  }) satisfies Prisma.PostWhereInput;

export const usedInProjects = (url: string) =>
  ({
    media: { array_contains: [{ src: url }] },
  }) satisfies Prisma.ProjectWhereInput;
