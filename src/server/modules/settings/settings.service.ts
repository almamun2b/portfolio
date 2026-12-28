import type { Background } from "@/lib/backgrounds";
import type { Profile, Social } from "@/lib/schemas/content";
import {
  assistantEnabledSchema,
  profileFormSchema,
  updateSocialsSchema,
  type EditorPosts,
  type ProfileFormInput,
} from "@/lib/schemas/settings";
import type { MediaDriver } from "@/lib/media/storage-config";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { problemOf } from "@/server/core/storage";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import type { z } from "zod";
import "server-only";
import { withCurrentAddresses } from "../media/media.addresses";
import {
  readProfile,
  readAssistantEnabled,
  readBackground,
  readEditorPosts,
  readSocials,
  toProfile,
  toSocials,
} from "./settings.model";
import * as repo from "./settings.repository";

export interface SettingsDTO {
  profile: Profile;
  socials: Social[];
  assistantEnabled: boolean;
  background: Background;
}

/** The stored documents, raw (`{years}` unexpanded), for the settings editor. */
export async function getSettings(): Promise<SettingsDTO> {
  await requireAccess("settings");
  return getSettingsCached();
}

async function getSettingsCached(): Promise<SettingsDTO> {
  "use cache";
  cacheTag(CACHE_TAGS.SETTINGS);
  cacheLife("admin");
  const [profile, socials, assistantEnabled, background] = await Promise.all([
    readProfile(),
    readSocials(),
    readAssistantEnabled(),
    readBackground(),
  ]);
  return { profile, socials, assistantEnabled, background };
}

export async function updateProfile(input: ProfileFormInput): Promise<Profile> {
  const actor = await assertAccess("settings");
  const form = profileFormSchema.parse(input);
  const profile = toProfile({
    ...form,
    // The CV may be a file of the library that was renamed since the form opened.
    resumeHref: await withCurrentAddresses(form.resumeHref),
  });
  await transaction(async (tx) => {
    await repo.write("profile", profile, tx);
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
  const actor = await assertAccess("settings");
  const socials = toSocials(updateSocialsSchema.parse(input));
  await transaction(async (tx) => {
    await repo.write("socials", socials, tx);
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
  const actor = await assertAccess("settings");
  const assistantEnabled = assistantEnabledSchema.parse(input);
  await transaction(async (tx) => {
    await repo.write("assistant", assistantEnabled, tx);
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

/** The moving background behind every public page. */
export async function updateBackground(
  background: Background,
): Promise<Background> {
  const actor = await assertAccess("settings");
  await transaction(async (tx) => {
    await repo.write("background", background, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "settings.update",
        targetType: "settings",
        targetId: "background",
        metadata: { background },
      },
      tx,
    );
  });
  return background;
}

/** Where uploads go from now on. Files that are stored already stay where they are. */
export async function updateStorageDriver(
  driver: MediaDriver,
): Promise<MediaDriver> {
  const actor = await assertAccess("storage");
  const problem = problemOf(driver);
  if (problem) throw AppError.validation(problem, { mediaDriver: [problem] });
  await transaction(async (tx) => {
    await repo.write("storage", driver, tx);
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

/** Read on every request an editor makes, so a change counts at once. */
export async function getEditorPosts(): Promise<EditorPosts> {
  "use cache";
  cacheTag(CACHE_TAGS.SETTINGS);
  cacheLife("admin");
  return readEditorPosts();
}

/** Which posts editors may change. For admins: an editor could lift the limit. */
export async function updateEditorPosts(
  editorPosts: EditorPosts,
): Promise<EditorPosts> {
  const actor = await assertAccess("editorAccess");
  await transaction(async (tx) => {
    await repo.write("editors", editorPosts, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "settings.update",
        targetType: "settings",
        targetId: "editors",
        metadata: { editorPosts },
      },
      tx,
    );
  });
  return editorPosts;
}
