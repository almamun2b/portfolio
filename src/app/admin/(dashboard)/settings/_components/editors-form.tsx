"use client";

import { Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/forms/action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card } from "@/components/ui/card";
import { RadioGroup } from "@/components/ui/radio-group";
import type { EditorPosts } from "@/lib/schemas/settings";
import { updateEditorsAction } from "@/server/modules/settings/settings.actions";

const loadSchema = () =>
  import("@/lib/schemas/settings").then((m) => m.updateEditorsSchema);

const CHOICES: { value: EditorPosts; label: string; description: string }[] = [
  {
    value: "all",
    label: "Every post",
    description: "Editors can write, edit, publish and delete any post.",
  },
  {
    value: "own",
    label: "Only their own posts",
    description: "Editors don't see posts that someone else wrote.",
  },
];

/** Only for admins: an editor could lift the limit otherwise. */
export function EditorsForm({ editorPosts }: { editorPosts: EditorPosts }) {
  const router = useRouter();
  return (
    <ActionForm
      action={updateEditorsAction}
      schema={loadSchema}
      successMessage="Editor access saved."
      onSuccess={() => {
        router.refresh();
      }}
      className="flex flex-col gap-6"
      aria-label="Editor settings"
    >
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Editors</h2>
          <p className="text-sm text-muted-foreground">
            Editors manage the content and the inbox, but not users, the audit
            log or file storage. Here you choose which blog posts they can work
            on.
          </p>
        </div>
        <RadioGroup
          name="editorPosts"
          label="Editors can change"
          variant="card"
          defaultValue={editorPosts}
          options={CHOICES}
        />
      </Card>
      <div className="flex justify-end">
        <SubmitButton pendingLabel="Saving">
          <Save aria-hidden="true" /> Save setting
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
