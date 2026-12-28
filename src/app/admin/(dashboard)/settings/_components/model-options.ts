import type { Option } from "@/components/ui/select-menu";
import {
  isPaid,
  modelName,
  MODELS,
  PROVIDER_INFO,
  splitModelId,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { NO_MODEL } from "@/lib/schemas/ai-models";

const makerOf = (id: string) => {
  const [provider] = splitModelId(id) ?? [];
  return provider ? PROVIDER_INFO[provider].maker : "";
};

/** The rows of the list: paid models, free ones, then those added on the page. */
export function modelOptions(
  more: readonly ModelChoice[],
  chosen: string,
  withKey: readonly ProviderName[],
  optional: boolean,
): Option[] {
  const listed = new Set(MODELS.map(({ id }) => id));
  const added = more.filter(({ id }) => !listed.has(id));
  const known = [...MODELS, ...added];
  const unknown =
    chosen && chosen !== NO_MODEL && !known.some(({ id }) => id === chosen)
      ? [{ id: chosen, label: modelName(chosen), paid: isPaid(chosen) }]
      : [];
  const row = (
    { id, label, about, paid }: ModelChoice,
    group: string,
  ): Option => {
    const [provider] = splitModelId(id) ?? [];
    const cost = listed.has(id) ? "" : paid ? "paid" : "free";
    const missing =
      provider && !withKey.includes(provider) ? "needs a key" : "";
    return {
      value: id,
      label,
      group,
      description: [makerOf(id), about, cost, missing]
        .filter(Boolean)
        .join(" · "),
    };
  };
  return [
    ...(optional ? [{ value: NO_MODEL, label: "No backup" }] : []),
    ...unknown.map((model) => row(model, "Chosen now")),
    ...MODELS.filter(({ paid }) => paid).map((model) => row(model, "Paid")),
    ...MODELS.filter(({ paid }) => !paid).map((model) =>
      row(model, "Free, within the company's limits"),
    ),
    ...added.map((model) => row(model, `More from ${makerOf(model.id)}`)),
  ];
}
