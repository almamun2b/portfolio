import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { getTech } from "@/lib/tech";
import { TECH_IDS } from "@/lib/tech-ids";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { listStorageChoices } from "@/server/modules/media/media.storage";
import { getSettings } from "@/server/modules/settings/settings.service";
import { toProfileForm } from "@/server/modules/settings/settings.model";
import { SettingsTabs } from "./_components/settings-tabs";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireAdmin();
  const [{ profile, socials, assistantEnabled }, storage] = await Promise.all([
    getSettings(),
    listStorageChoices(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Your name, contact details and links as they appear on every page, and how the site works."
      />
      <SettingsTabs
        profile={toProfileForm(profile)}
        socials={Object.fromEntries(socials.map((s) => [s.id, s.href]))}
        assistantEnabled={assistantEnabled}
        storage={storage}
        techOptions={TECH_IDS.map((id) => ({
          value: id,
          label: getTech(id).label,
        }))}
      />
    </div>
  );
}
