"use client";

import { Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card } from "@/components/ui/card";
import { updateAssistantAction } from "@/server/modules/settings/settings.actions";

const loadSchema = () =>
  import("@/lib/schemas/settings").then((m) => m.updateAssistantSchema);

export function AssistantForm({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  return (
    <ActionForm
      action={updateAssistantAction}
      schema={loadSchema}
      successMessage="Assistant visibility saved. The public site updates right away."
      onSuccess={() => {
        router.refresh();
      }}
      className="flex flex-col gap-6"
      aria-label="Assistant settings"
    >
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Public assistant</h2>
          <p className="text-sm text-muted-foreground">
            Show the assistant on every public page. It answers questions about
            your work from what this site publishes, with links to the pages.
          </p>
        </div>
        <CheckboxField
          name="assistantEnabled"
          label="Show Ask my assistant"
          hint="WhatsApp remains visible when the assistant is off."
          defaultChecked={enabled}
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
