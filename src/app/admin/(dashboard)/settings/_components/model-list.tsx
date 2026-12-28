"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  byCompany,
  PROVIDER_INFO,
  PROVIDERS,
  splitModelId,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { removeAiModelAction } from "@/server/modules/ai-models/ai-models.actions";
import { describeModel } from "./model-options";

const ROLES = ["Main model", "Backup", "Second backup"];

function ModelRow({
  model,
  role,
  onRemove,
}: {
  model: ModelChoice;
  /** What the assistant uses it for; it then has to stay. */
  role: string | undefined;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-4 py-2.5">
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-medium wrap-anywhere text-foreground">
          {model.label}
        </span>
        <span className="text-xs text-muted-foreground">
          {describeModel(model)}
        </span>
      </div>
      {role ? (
        <Badge variant="success">{role}</Badge>
      ) : (
        <Button variant="ghost" size="sm" onClick={onRemove}>
          <Trash2 aria-hidden="true" /> Remove
          <span className="sr-only"> {model.label}</span>
        </Button>
      )}
    </li>
  );
}

/** What is on the owner's list, company by company. */
export function ModelList({
  list,
  inUse,
  open,
}: {
  list: ModelChoice[];
  inUse: string[];
  /** The company that just got a model. */
  open: ProviderName | null;
}) {
  const id = useId();
  const router = useRouter();
  const [removing, setRemoving] = useState<ModelChoice | null>(null);
  // Apart, so that the window keeps its text while it closes.
  const [asking, setAsking] = useState(false);
  const remove = useConfirmAction({
    run: () => removeAiModelAction(null, { model: removing?.id ?? "" }),
    successMessage: `${removing?.label ?? "The model"} is off your list.`,
    onDone: () => {
      setAsking(false);
      router.refresh();
    },
  });
  const companies = PROVIDERS.map((provider) => ({
    provider,
    models: byCompany(list).filter(
      (model) => splitModelId(model.id)?.[0] === provider,
    ),
  })).filter(({ models }) => models.length > 0);

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-1">
      <h3 id={`${id}-title`} className="font-semibold">
        On your list
      </h3>
      <Accordion>
        {companies.map(({ provider, models }) => (
          <AccordionItem
            key={provider}
            defaultOpen={provider === open}
            title={
              <span className="flex flex-wrap items-center gap-2 text-sm">
                {PROVIDER_INFO[provider].label}
                <Badge variant="outline">
                  {models.length} {models.length === 1 ? "model" : "models"}
                </Badge>
              </span>
            }
          >
            <ul className="flex flex-col divide-y divide-border">
              {models.map((model) => (
                <ModelRow
                  key={model.id}
                  model={model}
                  role={ROLES[inUse.indexOf(model.id)]}
                  onRemove={() => {
                    setRemoving(model);
                    setAsking(true);
                  }}
                />
              ))}
            </ul>
          </AccordionItem>
        ))}
      </Accordion>
      <ConfirmDialog
        open={asking}
        onOpenChange={(next) => {
          setAsking(next);
          remove.clearError();
        }}
        title={`Remove ${removing?.label ?? "this model"} from your list?`}
        description="The assistant doesn't use it now. You can add it again at any time."
        confirmLabel="Remove model"
        tone="danger"
        pending={remove.pending}
        error={remove.error}
        onConfirm={remove.confirm}
      />
    </section>
  );
}
