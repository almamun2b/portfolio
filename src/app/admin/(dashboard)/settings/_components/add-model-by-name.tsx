"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, fieldIds, Input } from "@/components/ui/field";
import {
  isPaid,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { useAddModels } from "./use-add-models";

/** For a model that a company doesn't list, or that has no key yet. */
export function AddModelByName({
  provider,
  list,
  onAdded,
}: {
  provider: ProviderName;
  list: ModelChoice[];
  onAdded: () => void;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const { add, adding, error, setError } = useAddModels(() => {
    setName("");
    onAdded();
  });
  const hint = "Exactly as the company writes it, for example gpt-6-luna.";

  const submit = () => {
    const label = name.trim();
    const model = `${provider}:${label}`;
    if (!label) setError("Write the name of a model.");
    else if (/\s/.test(label)) setError("The name of a model has no spaces.");
    else if (list.some((choice) => choice.id === model))
      setError("This model is already on your list.");
    else add([{ id: model, label, paid: isPaid(model) }]);
  };

  return (
    <Field id={id} label="Or one by its name" hint={hint} error={error}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          {...fieldIds(id, { hint, error })}
          value={name}
          maxLength={150}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setName(event.target.value);
            // It was about what stood here before.
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !adding) submit();
          }}
        />
        <Button
          variant="outline"
          className="shrink-0"
          loading={adding}
          onClick={submit}
        >
          {adding ? null : <Plus aria-hidden="true" />}
          {adding ? "Adding" : "Add model"}
        </Button>
      </div>
    </Field>
  );
}
