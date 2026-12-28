import type { AiModelsDTO } from "@/lib/assistant/models";
import { AiKeysCard } from "./ai-keys-card";
import { AiModelsForm } from "./ai-models-form";
import { YourModelsCard } from "./your-models-card";

/** Everything the assistant needs to answer: keys, models, and how much a day. */
export function AiModelsPanel({ settings }: { settings: AiModelsDTO }) {
  return (
    <div className="flex flex-col gap-6">
      <AiKeysCard keys={settings.keys} />
      <AiModelsForm settings={settings} />
      <YourModelsCard settings={settings} />
    </div>
  );
}
