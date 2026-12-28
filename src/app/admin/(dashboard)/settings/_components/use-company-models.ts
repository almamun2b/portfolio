"use client";

import { useEffect, useState } from "react";
import type {
  AiKeyDTO,
  ModelChoice,
  ProviderName,
} from "@/lib/assistant/models";
import { listAiModelsAction } from "@/server/modules/ai-models/ai-models.actions";

type Answer = { models: ModelChoice[] } | { error: string };

export type CompanyModels =
  | { state: "none" | "needs-key" | "loading" }
  | { state: "ready"; models: ModelChoice[] }
  | { state: "failed"; error: string; retry: () => void };

const ask = async (provider: ProviderName): Promise<Answer> => {
  const result = await listAiModelsAction(null, { provider }).catch(() => ({
    ok: false as const,
    error: "The connection was lost.",
  }));
  return result.ok ? { models: result.data } : { error: result.error };
};

/**
 * Everything a company offers, asked for as soon as it is chosen. Each answer
 * is kept under its company and key while the page is open: going back shows
 * it at once, a new key asks again, and a late answer never lands under
 * another company.
 */
export function useCompanyModels(
  provider: ProviderName | null,
  keys: AiKeyDTO[],
): CompanyModels {
  const [answers, setAnswers] = useState<Partial<Record<string, Answer>>>({});
  const key = keys.find((one) => one.provider === provider);
  // OpenRouter shows its list to everyone.
  const allowed = provider === "openrouter" || key?.state === "saved";
  const id = `${provider ?? ""} ${key?.savedAt ?? ""}`;
  const answer = answers[id];
  const missing = provider !== null && allowed && !answer;

  useEffect(() => {
    if (!missing) return;
    void ask(provider).then((next) => {
      setAnswers((all) => ({ ...all, [id]: next }));
    });
  }, [missing, provider, id]);

  if (!provider) return { state: "none" };
  if (!allowed) return { state: "needs-key" };
  if (!answer) return { state: "loading" };
  if ("models" in answer) return { state: "ready", models: answer.models };
  return {
    state: "failed",
    error: answer.error,
    retry: () => {
      setAnswers((all) => ({ ...all, [id]: undefined }));
    },
  };
}
