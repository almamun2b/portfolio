import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/auth/permissions";
import { getTech } from "@/lib/tech";
import { TECH_IDS } from "@/lib/tech-ids";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { findFileId } from "@/server/modules/media/media.service";
import { listStorageChoices } from "@/server/modules/media/media.storage";
import {
  getEditorPosts,
  getSettings,
} from "@/server/modules/settings/settings.service";
import { toProfileForm } from "@/server/modules/settings/settings.model";
import { SettingsTabs } from "./_components/settings-tabs";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { role } = await requireAccess("settings");
  const [
    { profile, socials, assistantEnabled, background },
    storage,
    editorPosts,
  ] = await Promise.all([
    getSettings(),
    can(role, "storage") ? listStorageChoices() : null,
    can(role, "editorAccess") ? getEditorPosts() : null,
  ]);
  const resumeId = await findFileId(profile.resume.href);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Your name, contact details and links as they appear on every page, and how the site works."
      />
      <SettingsTabs
        profile={toProfileForm(profile)}
        resumeId={resumeId}
        socials={Object.fromEntries(socials.map((s) => [s.id, s.href]))}
        assistantEnabled={assistantEnabled}
        background={background}
        storage={storage}
        editorPosts={editorPosts}
        techOptions={TECH_IDS.map((id) => ({
          value: id,
          label: getTech(id).label,
        }))}
      />
    </div>
  );
}
