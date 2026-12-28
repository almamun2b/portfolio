"use client";

import { useState } from "react";
import type { AiModelsDTO, ModelChoice } from "@/lib/assistant/models";
import { AiKeysCard } from "./ai-keys-card";
import { AiModelsForm } from "./ai-models-form";
import { MoreModelsCard } from "./more-models-card";

/** Everything the assistant needs to answer: keys, models, and how much a day. */
export function AiModelsPanel({ settings }: { settings: AiModelsDTO }) {
  // Models that are not on the list we start with, looked up or typed below.
  const [more, setMore] = useState<ModelChoice[]>([]);
  return (
    <div className="flex flex-col gap-6">
      <AiKeysCard keys={settings.keys} />
      <AiModelsForm settings={settings} more={more} />
      <MoreModelsCard
        onAdd={(models) => {
          setMore((before) => [
            ...before.filter(({ id }) => models.every((m) => m.id !== id)),
            ...models,
          ]);
        }}
      />
    </div>
  );
}
