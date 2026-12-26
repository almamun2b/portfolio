import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { MediaDTO } from "@/lib/dto";
import { z } from "zod";
import { MEDIA_DRIVERS } from "@/lib/media/storage-config";
import { isOwnImage } from "@/lib/media/own-image";

export const mediaSelect = {
  id: true,
  kind: true,
  visibility: true,
  name: true,
  fileName: true,
  alt: true,
  url: true,
  driver: true,
  mimeType: true,
  size: true,
  width: true,
  height: true,
  duration: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MediaAssetSelect;

/** The column is text, so a store can be added without a migration. */
export const driverOf = (value: string) => z.enum(MEDIA_DRIVERS).parse(value);

type MediaRow = Prisma.MediaAssetGetPayload<{ select: typeof mediaSelect }>;

export function toMediaDTO(row: MediaRow): MediaDTO {
  return {
    id: row.id,
    kind: row.kind,
    visibility: row.visibility,
    name: row.name,
    fileName: row.fileName,
    alt: row.alt,
    url: row.url,
    // The optimizer has no session, so it can't read a private file.
    optimizable: row.visibility === "PUBLIC" && isOwnImage(row.url),
    driver: driverOf(row.driver),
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

/** The profile, when its CV is a file of the library and not one in /public. */
export const usedAsCv = (url: string) =>
  ({
    key: "profile",
    value: { path: ["resume", "href"], equals: url },
  }) satisfies Prisma.SiteSettingWhereInput;
