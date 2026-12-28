import { describe, expect, it } from "vitest";
import {
  describeModel,
  modelOptions,
  offeredOptions,
} from "@/app/admin/(dashboard)/settings/_components/model-options";
import { filterOptions } from "@/components/ui/_internal/use-selection";
import {
  MODELS,
  PROVIDER_INFO,
  PROVIDERS,
  type ModelChoice,
} from "@/lib/assistant/models";

const more: ModelChoice[] = [
  { id: "openrouter:maker/b:free", label: "Maker: B (free)", paid: false },
  { id: "openai:gpt-9", label: "gpt-9", paid: true },
];
const list = [...more, ...MODELS];
const options = modelOptions(list, "", PROVIDERS, false);
const found = (query: string) =>
  filterOptions(options, query)
    .map(({ value }) => value)
    .toSorted();
const those = (keep: (model: ModelChoice) => boolean) =>
  list
    .filter(keep)
    .map(({ id }) => id)
    .toSorted();

describe("the list of models", () => {
  it("goes company by company, always in the same order", () => {
    const groups = options.map(({ group }) => group);
    expect([...new Set(groups)]).toEqual(
      PROVIDERS.map((provider) => PROVIDER_INFO[provider].label),
    );
    // Each company once, not again further down.
    expect(groups.filter((group, i) => group !== groups[i - 1])).toHaveLength(
      PROVIDERS.length,
    );
  });

  it("finds every free model, or every paid one, and no other", () => {
    expect(found("free")).toEqual(those(({ paid }) => !paid));
    expect(found("Paid")).toEqual(those(({ paid }) => paid));
  });

  it("takes several words, in any order", () => {
    const freeOnes = those(
      ({ id, paid }) => id.startsWith("openrouter:") && !paid,
    );
    expect(found("openrouter free")).toEqual(freeOnes);
    expect(found(" free  OpenRouter ")).toEqual(freeOnes);
    expect(found("openrouter nothing")).toEqual([]);
  });

  it("says who made it, what it is and what it costs", () => {
    expect(options.find(({ label }) => label === "GPT-6.2 Sol")).toMatchObject({
      group: "OpenAI (ChatGPT)",
      description: "OpenAI · ChatGPT's strong all-round model · Paid",
    });
    expect(describeModel({ id: "groq:a/b", label: "b", paid: false })).toBe(
      "Groq · Free",
    );
  });

  it("keeps the chosen model, and says which ones need a key", () => {
    const rows = modelOptions([], "deepseek:other", ["openai"], true);
    expect(rows.map(({ value }) => value)).toEqual(["none", "deepseek:other"]);
    expect(rows[1]?.description).toBe("DeepSeek · Paid · Needs a key");
  });

  it("doesn't offer again what is on the list", () => {
    const offered = [...more, { id: "openai:x", label: "x", paid: true }];
    expect(
      offeredOptions(offered, list).map(({ disabled }) => disabled),
    ).toEqual([true, true, false]);
  });
});
