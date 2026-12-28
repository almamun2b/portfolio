"use client";

import { ListPlus, Plus } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, fieldIds, Input } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import {
  isPaid,
  isProvider,
  PROVIDER_INFO,
  PROVIDERS,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { listAiModelsAction } from "@/server/modules/ai-models/ai-models.actions";

/** Models that are not on the list yet: all a company has today, or one by its name. */
export function MoreModelsCard({
  onAdd,
}: {
  onAdd: (models: ModelChoice[]) => void;
}) {
  const id = useId();
  const [provider, setProvider] = useState<ProviderName>("openrouter");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const hint = "Exactly as the company writes it, for example gpt-6-luna.";
  const { maker } = PROVIDER_INFO[provider];

  const load = () => {
    setError(null);
    startLoading(async () => {
      const result = await listAiModelsAction(null, { provider }).catch(() => ({
        ok: false as const,
        error: "The connection was lost. Try again.",
      }));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onAdd(result.data);
      toast.success(
        `${String(result.data.length)} models from ${maker} are in the lists above now.`,
      );
    });
  };
  const add = () => {
    const model = name.trim();
    if (!model || /\s/.test(model)) {
      setError("Write the name of a model, without spaces.");
      return;
    }
    setError(null);
    const id = `${provider}:${model}`;
    onAdd([{ id, label: model, paid: isPaid(id) }]);
    setName("");
    toast.success(`${model} is in the lists above now.`);
  };

  return (
    <Card className="flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">More models</h2>
        <p className="text-sm text-muted-foreground">
          New models come out all the time. Get everything a company has today,
          or add one by its name, then choose it above.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field id={`${id}-company`} label="Company" className="sm:w-64">
          <Select
            id={`${id}-company`}
            value={provider}
            onChange={(event) => {
              if (isProvider(event.target.value))
                setProvider(event.target.value);
              setError(null);
            }}
          >
            {PROVIDERS.map((value) => (
              <option key={value} value={value}>
                {PROVIDER_INFO[value].label}
              </option>
            ))}
          </Select>
        </Field>
        <Button variant="outline" loading={loading} onClick={load}>
          {loading ? null : <ListPlus aria-hidden="true" />}
          {loading ? "Getting the list" : "Get all its models"}
        </Button>
      </div>
      <Field
        id={`${id}-name`}
        label="Or the name of one model"
        hint={hint}
        error={error}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            {...fieldIds(`${id}-name`, { hint, error })}
            value={name}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setName(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") add();
            }}
          />
          <Button variant="outline" className="shrink-0" onClick={add}>
            <Plus aria-hidden="true" /> Add model
          </Button>
        </div>
      </Field>
    </Card>
  );
}
