"use client";

import type { ComponentProps } from "react";
import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@/components/ui/tabs";
import type { ProfileFormInput } from "@/lib/schemas/settings";
import { ProfileForm } from "./profile-form";
import { AssistantForm } from "./assistant-form";
import { SocialsForm } from "./socials-form";
import { StorageForm } from "./storage-form";
import { SyncFilesCard } from "./sync-files-card";

export function SettingsTabs({
  profile,
  socials,
  assistantEnabled,
  storage,
  techOptions,
}: {
  profile: ProfileFormInput;
  socials: Record<string, string>;
  assistantEnabled: boolean;
  storage: ComponentProps<typeof SyncFilesCard>;
  techOptions: { value: string; label: string }[];
}) {
  return (
    <Tabs defaultValue="profile" className="flex flex-col gap-6">
      <TabsList label="Settings sections">
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="socials">Social links</TabsTrigger>
        <TabsTrigger value="assistant">Assistant</TabsTrigger>
        <TabsTrigger value="storage">File storage</TabsTrigger>
      </TabsList>
      <TabsPanel value="profile">
        <ProfileForm profile={profile} techOptions={techOptions} />
      </TabsPanel>
      <TabsPanel value="socials">
        <SocialsForm socials={socials} />
      </TabsPanel>
      <TabsPanel value="assistant">
        <AssistantForm enabled={assistantEnabled} />
      </TabsPanel>
      <TabsPanel value="storage">
        <div className="flex flex-col gap-6">
          <StorageForm {...storage} />
          <SyncFilesCard {...storage} />
        </div>
      </TabsPanel>
    </Tabs>
  );
}
