import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import {
  DRIVER_LABELS,
  MEDIA_DRIVERS,
  type MediaDriver,
} from "@/lib/media/storage-config";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import {
  environmentDriver,
  openStorage,
  prefixOf,
  problemOf,
  type MediaStorage,
} from "@/server/core/storage";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { readStorageDriver } from "@/server/modules/settings/settings.model";

async function chosenDriver(): Promise<MediaDriver | null> {
  "use cache";
  cacheTag(CACHE_TAGS.SETTINGS);
  cacheLife("admin");
  return readStorageDriver();
}

/**
 * Where new files go: the choice in Settings, or the environment's. Files that
 * are stored already stay where they are (`MediaAsset.driver`). A chosen store
 * that lost its keys is reported, never quietly swapped for another.
 */
export const uploadDriver = async (): Promise<MediaDriver> =>
  (await chosenDriver()) ?? environmentDriver;

/** For the media page: why nothing can be uploaded, or null. */
export async function uploadProblem(): Promise<string | null> {
  await requireAdmin();
  return problemOf(await uploadDriver());
}

/** The store, or an error made for the admin. */
export async function requireStorage(
  driver: MediaDriver,
): Promise<MediaStorage> {
  const problem = problemOf(driver);
  if (problem)
    throw AppError.conflict(
      `${DRIVER_LABELS[driver]} is not set up. ${problem}`,
    );
  return openStorage(driver);
}

/** Files that are in this store but not in this project's folder of it. */
export function outsideFolder(driver: MediaDriver) {
  const prefix = prefixOf(driver);
  const folder = prefix && `${prefix}/`;
  return {
    driver,
    NOT: {
      OR: ["public/", "private/"].map((visibility) => ({
        pathname: { startsWith: folder + visibility },
      })),
    },
  } satisfies Prisma.MediaAssetWhereInput;
}

export interface StorageChoice {
  driver: MediaDriver;
  /** What is missing before it can be chosen. */
  problem: string | null;
  /** Used when nothing is chosen. */
  isDefault: boolean;
  /** How many files of the library are in it. */
  files: number;
}

/** For the settings page. */
export async function listStorageChoices(): Promise<{
  current: MediaDriver;
  choices: StorageChoice[];
  /** Files in the current store that Sync would bring to the right folder. */
  misplaced: number;
}> {
  await requireAdmin();
  const current = await uploadDriver();
  const [stored, misplaced] = await Promise.all([
    db.mediaAsset.groupBy({ by: ["driver"], _count: true }),
    db.mediaAsset.count({ where: outsideFolder(current) }),
  ]);
  return {
    current,
    misplaced,
    choices: MEDIA_DRIVERS.map((driver) => ({
      driver,
      problem: problemOf(driver),
      isDefault: driver === environmentDriver,
      files: stored.find((row) => row.driver === driver)?._count ?? 0,
    })),
  };
}
