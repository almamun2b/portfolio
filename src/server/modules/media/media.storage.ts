import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  DRIVER_LABELS,
  MEDIA_DRIVERS,
  type MediaDriver,
} from "@/lib/media/storage-config";
import { CACHE_TAGS } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import {
  environmentDriver,
  openStorage,
  problemOf,
  type MediaStorage,
} from "@/server/core/storage";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { readStorageDriver } from "@/server/modules/settings/settings.model";
import * as repo from "./media.repository";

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
  await requireAccess("media");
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
  await requireAccess("storage");
  const current = await uploadDriver();
  const [stored, misplaced] = await Promise.all([
    repo.countByDriver(),
    repo.countOutsideFolder(current),
  ]);
  return {
    current,
    misplaced,
    choices: MEDIA_DRIVERS.map((driver) => ({
      driver,
      problem: problemOf(driver),
      isDefault: driver === environmentDriver,
      files: stored.get(driver) ?? 0,
    })),
  };
}
