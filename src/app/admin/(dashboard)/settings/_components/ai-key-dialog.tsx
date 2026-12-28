"use client";

import { Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/forms/action-form";
import { PasswordField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Dialog } from "@/components/ui/dialog";
import { PROVIDER_INFO, type ProviderName } from "@/lib/assistant/models";
import { saveAiKeyAction } from "@/server/modules/ai-models/ai-models.actions";

const loadSchema = () =>
  import("@/lib/schemas/ai-models").then((m) => m.saveAiKeySchema);

export function AiKeyDialog({
  provider,
  open,
  onOpenChange,
}: {
  provider: ProviderName;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { label } = PROVIDER_INFO[provider];
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Key for ${label}`}
      size="sm"
    >
      {/* Gone with the window, and with it what was typed. */}
      {open ? (
        <ActionForm
          action={saveAiKeyAction}
          schema={loadSchema}
          successMessage={`The key for ${label} is saved. Test one of its models to see that it works.`}
          onSuccess={() => {
            onOpenChange(false);
            router.refresh();
          }}
          className="flex flex-col gap-5"
          aria-label={`Key for ${label}`}
        >
          <input type="hidden" name="provider" value={provider} />
          <PasswordField
            name="apiKey"
            label="API key"
            hint="It replaces the one that is saved, if there is one."
            autoComplete="off"
            required
          />
          <div className="flex justify-end">
            <SubmitButton pendingLabel="Saving">
              <Save aria-hidden="true" /> Save key
            </SubmitButton>
          </div>
        </ActionForm>
      ) : null}
    </Dialog>
  );
}
