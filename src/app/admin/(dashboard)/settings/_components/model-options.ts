import type { Option } from "@/components/ui/select-menu";
import {
  byCompany,
  isPaid,
  modelName,
  PROVIDER_INFO,
  splitModelId,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { NO_MODEL } from "@/lib/schemas/ai-models";

const infoOf = (id: string) => {
  const [provider] = splitModelId(id) ?? [];
  return provider ? PROVIDER_INFO[provider] : undefined;
};

/**
 * "OpenAI · Its small, cheap model · Paid". The search looks in here too, so
 * every model says Free or Paid, and never the other word.
 */
export const describeModel = (
  { id, about, paid }: ModelChoice,
  more?: string | false,
): string =>
  [infoOf(id)?.maker, about, paid ? "Paid" : "Free", more]
    .filter(Boolean)
    .join(" · ");

/** The rows of a list to choose one model from, company by company. */
export function modelOptions(
  list: readonly ModelChoice[],
  chosen: string,
  withKey: readonly ProviderName[],
  optional: boolean,
): Option[] {
  // The one in use may have come from elsewhere than the list.
  const missing =
    chosen && chosen !== NO_MODEL && !list.some(({ id }) => id === chosen)
      ? [{ id: chosen, label: modelName(chosen), paid: isPaid(chosen) }]
      : [];
  return [
    ...(optional ? [{ value: NO_MODEL, label: "No backup" }] : []),
    ...byCompany([...list, ...missing]).map((model) => {
      const [provider] = splitModelId(model.id) ?? [];
      return {
        value: model.id,
        label: model.label,
        group: infoOf(model.id)?.label,
        description: describeModel(
          model,
          provider && !withKey.includes(provider) && "Needs a key",
        ),
      };
    }),
  ];
}

/** The rows of a company's own list. What the owner has already can't be added again. */
export function offeredOptions(
  offered: readonly ModelChoice[],
  list: readonly ModelChoice[],
): Option[] {
  const mine = new Set(list.map(({ id }) => id));
  return offered.map((model) => {
    const added = mine.has(model.id);
    return {
      value: model.id,
      label: model.label,
      disabled: added,
      description: describeModel(model, added && "Already on your list"),
    };
  });
}
