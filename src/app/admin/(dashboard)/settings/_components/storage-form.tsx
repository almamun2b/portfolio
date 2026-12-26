"use client";

import { Cloud, HardDrive, Save, Triangle } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ActionForm } from "@/components/forms/action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card } from "@/components/ui/card";
import { RadioGroup } from "@/components/ui/radio-group";
import { DRIVER_LABELS, type MediaDriver } from "@/lib/media/storage-config";
import type { StorageChoice } from "@/server/modules/media/media.storage";
import { updateStorageAction } from "@/server/modules/settings/settings.actions";

const loadSchema = () =>
  import("@/lib/schemas/settings").then((m) => m.updateStorageSchema);

const ABOUT: Record<MediaDriver, { icon: ReactNode; text: string }> = {
  disk: {
    icon: <HardDrive aria-hidden="true" />,
    text: "A folder on the computer the site runs on.",
  },
  "vercel-blob": {
    icon: <Triangle aria-hidden="true" />,
    text: "The private Blob store of the Vercel project.",
  },
  cloudinary: {
    icon: <Cloud aria-hidden="true" />,
    text: "Your Cloudinary account.",
  },
};

/** Which store new uploads go to. The keys themselves stay in the environment. */
export function StorageForm({
  current,
  choices,
}: {
  current: MediaDriver;
  choices: StorageChoice[];
}) {
  const router = useRouter();
  return (
    <ActionForm
      action={updateStorageAction}
      schema={loadSchema}
      successMessage="File storage saved. New uploads go there from now on."
      onSuccess={() => {
        router.refresh();
      }}
      className="flex flex-col gap-6"
      aria-label="File storage settings"
    >
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">File storage</h2>
          <p className="text-sm text-muted-foreground">
            Where new uploads are kept. Files you already have stay where they
            are and keep working, as long as that storage stays set up.
            “Default” marks the one this site uses until you save a choice here.
          </p>
        </div>
        <RadioGroup
          name="mediaDriver"
          label="Keep new files in"
          variant="card"
          defaultValue={current}
          options={choices.map(({ driver, problem, isDefault }) => ({
            value: driver,
            label: `${DRIVER_LABELS[driver]}${isDefault ? " (default)" : ""}`,
            icon: ABOUT[driver].icon,
            // The one in use stays selectable, or the form would send nothing.
            disabled: problem !== null && driver !== current,
            description: problem ?? ABOUT[driver].text,
          }))}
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
