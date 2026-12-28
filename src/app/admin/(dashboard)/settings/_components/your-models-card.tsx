"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import type { AiModelsDTO, ProviderName } from "@/lib/assistant/models";
import { AddModels } from "./add-models";
import { ModelList } from "./model-list";

/** The models to choose from: what is on the list, and how to put more on it. */
export function YourModelsCard({
  settings: { list, models, keys },
}: {
  settings: AiModelsDTO;
}) {
  const [addedTo, setAddedTo] = useState<ProviderName | null>(null);
  return (
    <Card className="flex flex-col gap-6 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Your models</h2>
        <p className="text-sm text-muted-foreground">
          These are the models you can choose above. Pick the ones you want from
          a company&apos;s own list. They are saved right away.
        </p>
      </div>
      <AddModels list={list} keys={keys} onAdded={setAddedTo} />
      <ModelList list={list} inUse={models} open={addedTo} />
    </Card>
  );
}
