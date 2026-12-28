"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, fieldIds } from "@/components/ui/field";
import { SelectMenu } from "@/components/ui/select-menu";
import type { ModelChoice } from "@/lib/assistant/models";
import { offeredOptions } from "./model-options";
import { useAddModels } from "./use-add-models";

/** Everything a company offers, to tick what should go on the list. */
export function OfferedModels({
  maker,
  offered,
  list,
  onAdded,
}: {
  maker: string;
  offered: ModelChoice[];
  list: ModelChoice[];
  onAdded: () => void;
}) {
  const id = useId();
  const [picked, setPicked] = useState<string[]>([]);
  const { add, adding, error, setError } = useAddModels(() => {
    setPicked([]);
    onAdded();
  });
  const free = offered.filter(({ paid }) => !paid).length;
  const count = picked.length;
  const hint = `${String(offered.length)} models, ${free === 0 ? "none" : String(free)} of them free. Search for a name, or for “free” or “paid”.`;

  return (
    <Field id={id} label={`Models from ${maker}`} hint={hint} error={error}>
      <span role="status" className="sr-only">
        {`${String(offered.length)} models from ${maker} are ready to choose from.`}
      </span>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <SelectMenu
          {...fieldIds(id, { hint, error })}
          multiple
          searchable
          selectAll
          label={`Models from ${maker}`}
          placeholder="Tick the models you want"
          searchPlaceholder="Search by name, free or paid"
          options={offeredOptions(offered, list)}
          value={picked}
          onValueChange={(next) => {
            setPicked(next);
            setError(null);
          }}
        />
        <Button
          className="shrink-0"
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
    </Field>
  );
}
