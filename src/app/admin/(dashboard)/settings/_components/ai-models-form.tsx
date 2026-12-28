"use client";

import { Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card } from "@/components/ui/card";
import type { AiModelsDTO, ModelChoice } from "@/lib/assistant/models";
import { NO_MODEL } from "@/lib/schemas/ai-models";
import { updateAiModelsAction } from "@/server/modules/ai-models/ai-models.actions";
import { ModelField } from "./model-field";

const loadSchema = () =>
  import("@/lib/schemas/ai-models").then((m) => m.updateAiModelsSchema);

const BACKUPS = [
  { name: "firstBackup", label: "Backup" },
  { name: "secondBackup", label: "Second backup" },
];

/** Which model answers, and which ones step in for it. */
export function AiModelsForm({
  settings: { models, dailyLimit, keys },
  more,
}: {
  settings: AiModelsDTO;
  more: ModelChoice[];
}) {
  const router = useRouter();
  const withKey = keys
    .filter(({ state }) => state === "saved")
    .map(({ provider }) => provider);
  return (
    <ActionForm
      action={updateAiModelsAction}
      schema={loadSchema}
      successMessage="Models saved. They answer from the next question on."
      onSuccess={() => {
        router.refresh();
      }}
      aria-label="Models of the assistant"
    >
      <Card className="flex flex-col gap-6 p-5 sm:p-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Models</h2>
          <p className="text-sm text-muted-foreground">
            The main model answers. When it can&apos;t, because its free quota
            is used up or its company has a problem, the same question goes to
            the backup. “Test” asks the model a real question, also before you
            save.
          </p>
        </div>
        <ModelField
          name="mainModel"
          label="Main model"
          initial={models[0] ?? ""}
          more={more}
          withKey={withKey}
        />
        {BACKUPS.map(({ name, label }, i) => (
          <ModelField
            key={name}
            name={name}
            label={label}
            initial={models[i + 1] ?? NO_MODEL}
            more={more}
            withKey={withKey}
            optional
          />
        ))}
        <TextField
          name="dailyLimit"
          label="Questions a day"
          hint="From all visitors together. This is what keeps a paid model from costing more than you want."
          type="number"
          inputMode="numeric"
          min={1}
          defaultValue={dailyLimit}
          className="sm:max-w-40"
          required
        />
        <div className="flex justify-end">
          <SubmitButton pendingLabel="Saving">
            <Save aria-hidden="true" /> Save models
          </SubmitButton>
        </div>
      </Card>
    </ActionForm>
  );
}
