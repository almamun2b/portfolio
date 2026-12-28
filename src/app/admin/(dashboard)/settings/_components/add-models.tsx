"use client";

import { Plus, RotateCw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, fieldIds } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { SelectMenu } from "@/components/ui/select-menu";
import {
  isProvider,
  PROVIDER_INFO,
  PROVIDERS,
  type AiKeyDTO,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { offeredOptions } from "./model-options";
import { useAddModels } from "./use-add-models";
import { useCompanyModels, type CompanyModels } from "./use-company-models";

const PLACEHOLDER: Record<CompanyModels["state"], string> = {
  none: "Choose a company first",
  "needs-key": "Needs a key",
  loading: "Getting the models…",
  ready: "Tick the models you want",
  failed: "No models",
};

function hintOf(offer: CompanyModels, provider: ProviderName | null): string {
  if (offer.state === "needs-key" && provider)
    return `Save a key for ${PROVIDER_INFO[provider].label} above to see its models.`;
  if (offer.state === "loading") return "Getting the models…";
  if (offer.state !== "ready")
    return "Choose a company to see everything it offers today.";
  const free = offer.models.filter(({ paid }) => !paid).length;
  return `${String(offer.models.length)} models, ${free === 0 ? "none" : String(free)} of them free. Search for a name, or for “free” or “paid”.`;
}

/** Puts models on the list, out of everything a company has today. */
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
  const companyRef = useRef<HTMLSelectElement>(null);
  const [provider, setProvider] = useState<ProviderName | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const offer = useCompanyModels(provider, keys);
  const { add, adding, error, setError } = useAddModels(() => {
    setPicked([]);
    if (provider) onAdded(provider);
  });
  const offered = offer.state === "ready" ? offer.models : [];
  const count = picked.length;
  const problem = error ?? (offer.state === "failed" ? offer.error : null);
  const hint = problem ? undefined : hintOf(offer, provider);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-5 rounded-2xl border border-border bg-muted/40 p-4 sm:p-5"
    >
      <h3 id={`${id}-title`} className="font-semibold">
        Add models
      </h3>
      <div className="grid gap-x-3 gap-y-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] sm:gap-y-2">
        <Field id={`${id}-company`} label="Company">
          <Select
            ref={companyRef}
            id={`${id}-company`}
            value={provider ?? ""}
            disabled={adding}
            onChange={({ target }) => {
              setProvider(isProvider(target.value) ? target.value : null);
              setPicked([]);
              setError(null);
            }}
          >
            <option value="">Choose a company</option>
            {PROVIDERS.map((value) => (
              <option key={value} value={value}>
                {PROVIDER_INFO[value].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id={`${id}-models`} label="Models">
          <SelectMenu
            {...fieldIds(`${id}-models`, { hint, error: problem })}
            multiple
            searchable
            selectAll
            // Open to the keyboard while the list is on its way, or Tab skips it.
            disabled={
              (offer.state !== "ready" && offer.state !== "loading") || adding
            }
            label={
              provider
                ? `Models from ${PROVIDER_INFO[provider].maker}`
                : "Models"
            }
            placeholder={PLACEHOLDER[offer.state]}
            emptyText={
              offer.state === "ready" ? undefined : PLACEHOLDER[offer.state]
            }
            searchPlaceholder="Search by name, free or paid"
            options={offeredOptions(offered, list)}
            value={picked}
            onValueChange={(next) => {
              setPicked(next);
              setError(null);
            }}
          />
        </Field>
        <div className="flex flex-col gap-2 text-sm sm:order-last sm:col-span-full">
          {hint ? (
            <p
              id={`${id}-models-hint`}
              role="status"
              className="text-muted-foreground"
            >
              {hint}
            </p>
          ) : null}
          {problem ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p
                id={`${id}-models-error`}
                role="alert"
                className="font-medium text-error"
              >
                {problem}
              </p>
              {offer.state === "failed" ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    // This button goes away, and would take the focus with it.
                    companyRef.current?.focus();
                    offer.retry();
                  }}
                >
                  <RotateCw aria-hidden="true" /> Try again
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
        {/* As far down as the fields, which have a label above them. */}
        <Button
          className="sm:mt-7"
          loading={adding}
          disabled={count === 0}
          onClick={() => {
            add(offered.filter((model) => picked.includes(model.id)));
          }}
        >
          {adding ? null : <Plus aria-hidden="true" />}
          {adding
            ? "Adding"
            : count === 0
              ? "Add models"
              : `Add ${String(count)} ${count === 1 ? "model" : "models"}`}
        </Button>
      </div>
    </section>
  );
}
