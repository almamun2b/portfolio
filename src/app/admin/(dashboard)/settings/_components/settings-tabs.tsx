"use client";

import type { ComponentProps } from "react";
import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@/components/ui/tabs";
import type { AssistantStatusDTO } from "@/lib/assistant/admin";
import type { Background } from "@/lib/backgrounds";
import type { EditorPosts, ProfileFormInput } from "@/lib/schemas/settings";
import { EditorsForm } from "./editors-form";
import { KnowledgeCard } from "./knowledge-card";
import { ProfileForm } from "./profile-form";
import { AssistantForm } from "./assistant-form";
import { BackgroundForm } from "./background-form";
import { SocialsForm } from "./socials-form";
import { StorageForm } from "./storage-form";
import { SyncFilesCard } from "./sync-files-card";

export function SettingsTabs({
  profile,
  resumeId,
  socials,
  assistantEnabled,
  assistant,
  background,
  storage,
  editorPosts,
  techOptions,
}: {
  profile: ProfileFormInput;
  /** The resume's file in the library, once one was uploaded. */
  resumeId: string | null;
  socials: Record<string, string>;
  assistantEnabled: boolean;
  background: Background;
  /** Null for someone who may not see or change it, as below. */
  assistant: AssistantStatusDTO | null;
  storage: ComponentProps<typeof SyncFilesCard> | null;
  editorPosts: EditorPosts | null;
  techOptions: { value: string; label: string }[];
}) {
  return (
    <Tabs defaultValue="profile" className="flex flex-col gap-6">
      <TabsList label="Settings sections">
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="socials">Social links</TabsTrigger>
        <TabsTrigger value="background">Background</TabsTrigger>
        <TabsTrigger value="assistant">Assistant</TabsTrigger>
        {storage ? (
          <TabsTrigger value="storage">File storage</TabsTrigger>
        ) : null}
        {editorPosts ? (
          <TabsTrigger value="editors">Editors</TabsTrigger>
        ) : null}
      </TabsList>
      <TabsPanel value="profile">
        <ProfileForm
          profile={profile}
          resumeId={resumeId}
          techOptions={techOptions}
        />
      </TabsPanel>
      <TabsPanel value="socials">
        <SocialsForm socials={socials} />
      </TabsPanel>
      <TabsPanel value="background">
        <BackgroundForm current={background} />
      </TabsPanel>
      <TabsPanel value="assistant">
        <div className="flex flex-col gap-6">
          <AssistantForm enabled={assistantEnabled} />
          {assistant ? <KnowledgeCard status={assistant} /> : null}
        </div>
      </TabsPanel>
      {storage ? (
        <TabsPanel value="storage">
          <div className="flex flex-col gap-6">
            <StorageForm {...storage} />
            <SyncFilesCard {...storage} />
          </div>
        </TabsPanel>
      ) : null}
      {editorPosts ? (
        <TabsPanel value="editors">
          <EditorsForm editorPosts={editorPosts} />
        </TabsPanel>
      ) : null}
    </Tabs>
  );
}
