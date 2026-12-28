"use client";

import { ListPlus } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, fieldIds } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import {
  isProvider,
  PROVIDER_INFO,
  PROVIDERS,
  type AiKeyDTO,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { listAiModelsAction } from "@/server/modules/ai-models/ai-models.actions";
import { AddModelByName } from "./add-model-by-name";
import { OfferedModels } from "./offered-models";

/** Puts models on the list: out of everything a company has today, or one by its name. */
export function AddModels({
  list,
  keys,
  onAdded,
}: {
  list: ModelChoice[];
  keys: AiKeyDTO[];
  onAdded: (provider: ProviderName) => void;
}) {
  const id = useId();
  const [provider, setProvider] = useState<ProviderName>("openrouter");
  const [offered, setOffered] = useState<ModelChoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const { label, maker } = PROVIDER_INFO[provider];
  // OpenRouter shows its list to everyone.
  const needsKey =
    provider !== "openrouter" &&
    keys.some((key) => key.provider === provider && key.state !== "saved");
  const hint = needsKey
    ? `Save a key for ${label} above to see its models.`
    : undefined;

  const load = () => {
    setError(null);
    startLoading(async () => {
      const result = await listAiModelsAction(null, { provider }).catch(() => ({
        ok: false as const,
        error: "The connection was lost. Try again.",
      }));
      if (result.ok) setOffered(result.data);
      else setError(result.error);
    });
  };
  const added = () => {
    onAdded(provider);
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-5 rounded-2xl border border-border bg-muted/40 p-4 sm:p-5"
    >
      <h3 id={`${id}-title`} className="font-semibold">
        Add models
      </h3>
      <Field id={`${id}-company`} label="Company" hint={hint} error={error}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select
            {...fieldIds(`${id}-company`, { hint, error })}
            value={provider}
            disabled={loading}
            onChange={(event) => {
              if (isProvider(event.target.value))
                setProvider(event.target.value);
              setOffered(null);
              setError(null);
            }}
          >
            {PROVIDERS.map((value) => (
              <option key={value} value={value}>
                {PROVIDER_INFO[value].label}
              </option>
            ))}
          </Select>
          <Button
            variant="outline"
            className="shrink-0"
            loading={loading}
            disabled={needsKey}
            onClick={load}
          >
            {loading ? null : <ListPlus aria-hidden="true" />}
            {loading ? "Getting the list" : "Get all its models"}
          </Button>
        </div>
      </Field>
      {offered ? (
        <OfferedModels
          key={provider}
          maker={maker}
          offered={offered}
          list={list}
          onAdded={added}
        />
      ) : null}
      <AddModelByName provider={provider} list={list} onAdded={added} />
    </section>
  );
}
