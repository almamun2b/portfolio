import type { Profile, Social } from "@/lib/schemas/content";
import {
  assistantEnabledSchema,
  profileFormSchema,
  updateSocialsSchema,
  type ProfileFormInput,
} from "@/lib/schemas/settings";
import type { MediaDriver } from "@/lib/media/storage-config";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { problemOf } from "@/server/core/storage";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import type { z } from "zod";
import "server-only";
import { withCurrentAddresses } from "../media/media.addresses";
import {
  readProfile,
  readAssistantEnabled,
  readSocials,
  toProfile,
  toSocials,
} from "./settings.model";

export interface SettingsDTO {
  profile: Profile;
  socials: Social[];
  assistantEnabled: boolean;
}

/** The stored documents, raw (`{years}` unexpanded), for the settings editor. */
export async function getSettings(): Promise<SettingsDTO> {
  await requireAdmin();
  return getSettingsCached();
}

async function getSettingsCached(): Promise<SettingsDTO> {
  "use cache";
  cacheTag(CACHE_TAGS.SETTINGS);
  cacheLife("admin");
  const [profile, socials, assistantEnabled] = await Promise.all([
    readProfile(),
    readSocials(),
    readAssistantEnabled(),
  ]);
  return { profile, socials, assistantEnabled };
}

export async function updateProfile(input: ProfileFormInput): Promise<Profile> {
  const actor = await assertAdmin();
  const form = profileFormSchema.parse(input);
  const profile = toProfile({
    ...form,
    // The CV may be a file of the library that was renamed since the form opened.
    resumeHref: await withCurrentAddresses(form.resumeHref),
  });
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({
      where: { key: "profile" },
      create: { key: "profile", value: profile },
      update: { value: profile },
    });
    await writeAudit(
      {
        actorId: actor.id,
        action: "settings.update",
        targetType: "settings",
        targetId: "profile",
      },
      tx,
    );
  });
  return profile;
}

export async function updateSocials(
  input: z.input<typeof updateSocialsSchema>,
): Promise<Social[]> {
  const actor = await assertAdmin();
  const socials = toSocials(updateSocialsSchema.parse(input));
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({
      where: { key: "socials" },
      create: { key: "socials", value: socials },
      update: { value: socials },
    });
    await writeAudit(
      {
        actorId: actor.id,
        action: "settings.update",
        targetType: "settings",
        targetId: "socials",
      },
      tx,
    );
  });
  return socials;
}

export async function updateAssistantEnabled(input: boolean): Promise<boolean> {
  const actor = await assertAdmin();
  const assistantEnabled = assistantEnabledSchema.parse(input);
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({
      where: { key: "assistant" },
      create: { key: "assistant", value: assistantEnabled },
      update: { value: assistantEnabled },
    });
    await writeAudit(
      {
        actorId: actor.id,
        action: "settings.update",
        targetType: "settings",
        targetId: "assistant",
      },
      tx,
    );
  });
  return assistantEnabled;
}

/** Where uploads go from now on. Files that are stored already stay where they are. */
export async function updateStorageDriver(
  driver: MediaDriver,
): Promise<MediaDriver> {
  const actor = await assertAdmin();
  const problem = problemOf(driver);
  if (problem) throw AppError.validation(problem, { mediaDriver: [problem] });
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({
      where: { key: "storage" },
      create: { key: "storage", value: driver },
      update: { value: driver },
    });
    await writeAudit(
      {
        actorId: actor.id,
        action: "settings.update",
        targetType: "settings",
        targetId: "storage",
        metadata: { driver },
      },
      tx,
    );
  });
  return driver;
}
