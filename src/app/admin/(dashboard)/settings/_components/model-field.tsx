"use client";

import { FlaskConical } from "lucide-react";
import { useState, useTransition } from "react";
import { useFieldWiring } from "@/components/forms/form-fields";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SelectMenu } from "@/components/ui/select-menu";
import type { ActionResult } from "@/lib/action-result";
import type { ModelCheckDTO } from "@/lib/assistant/admin";
import {
  PROVIDER_INFO,
  splitModelId,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { NO_MODEL } from "@/lib/schemas/ai-models";
import { testModelAction } from "@/server/modules/assistant/assistant.actions";
import { modelOptions } from "./model-options";

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function CheckResult({ result }: { result: ActionResult<ModelCheckDTO> }) {
  if (!result.ok)
    return (
      <Alert tone="danger" title="It doesn't work yet" live>
        {result.error}
      </Alert>
    );
  const { text, firstWordMs, totalMs } = result.data;
  return (
    <Alert tone="success" title="It works" live>
      “{text}” First word after {seconds(firstWordMs)}, all of it after{" "}
      {seconds(totalMs)}.
    </Alert>
  );
}

/** One model out of the list, and a button that tries it out. */
export function ModelField({
  name,
  label,
  initial,
  list,
  withKey,
  optional = false,
}: {
  name: string;
  label: string;
  initial: string;
  /** What there is to choose from. */
  list: ModelChoice[];
  /** Companies with a key. */
  withKey: ProviderName[];
  optional?: boolean;
}) {
  const [model, setModel] = useState(initial);
  const [check, setCheck] = useState<{
    model: string;
    result: ActionResult<ModelCheckDTO>;
  } | null>(null);
  const [testing, startTest] = useTransition();
  const { id, error, aria } = useFieldWiring(name, undefined);
  const [provider] = splitModelId(model) ?? [];
  const missing = provider !== undefined && !withKey.includes(provider);

  const test = () => {
    startTest(async () => {
      setCheck(null);
      const result = await testModelAction(null, { model }).catch(() => ({
        ok: false as const,
        error: "The connection was lost. Try again.",
      }));
      setCheck({ model, result });
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <Field
        id={id}
        name={name}
        label={label}
        error={error}
        warning={
          missing
            ? `Save a key for ${PROVIDER_INFO[provider].label} above, or this model can't answer.`
            : undefined
        }
        required={!optional}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <SelectMenu
            {...aria}
            name={name}
            label={label}
            searchable
            searchPlaceholder="Search by name, company, free or paid"
            options={modelOptions(list, model, withKey, optional)}
            value={model}
            onValueChange={setModel}
          />
          <Button
            variant="outline"
            className="shrink-0"
            loading={testing}
            disabled={!provider || missing}
            onClick={test}
          >
            {testing ? null : <FlaskConical aria-hidden="true" />}
            {testing ? "Testing" : "Test"}
            <span className="sr-only"> the {label.toLowerCase()}</span>
          </Button>
        </div>
      </Field>
      {check?.model === model && model !== NO_MODEL ? (
        <CheckResult result={check.result} />
      ) : null}
    </div>
  );
}
