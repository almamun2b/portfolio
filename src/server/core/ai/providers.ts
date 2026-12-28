import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";
import { env } from "@/env";
import type { ProviderName } from "@/lib/assistant/models";

// How to reach each company. What people see of them is in
// src/lib/assistant/models.ts.

const ADDRESSES: Record<ProviderName, string> = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  google: "https://generativelanguage.googleapis.com/v1beta",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

/** The tests put a stand-in there, one folder for each company. */
export const addressOf = (provider: ProviderName): string =>
  env.AI_BASE_URL ? `${env.AI_BASE_URL}/${provider}` : ADDRESSES[provider];

const access = (provider: ProviderName, apiKey: string) => ({
  apiKey,
  baseURL: addressOf(provider),
});

type LanguageModel = Parameters<typeof wrapLanguageModel>[0]["model"];

const LANGUAGE_MODELS: Record<
  ProviderName,
  (model: string, apiKey: string) => LanguageModel
> = {
  openai: (model, key) =>
    wrapLanguageModel({
      model: createOpenAI(access("openai", key)).languageModel(model),
      // OpenAI would otherwise keep every question and answer for 30 days.
      middleware: defaultSettingsMiddleware({
        settings: { providerOptions: { openai: { store: false } } },
      }),
    }),
  anthropic: (model, key) =>
    createAnthropic(access("anthropic", key)).languageModel(model),
  google: (model, key) =>
    createGoogle(access("google", key)).languageModel(model),
  groq: (model, key) => createGroq(access("groq", key)).languageModel(model),
  openrouter: (model, key) =>
    createOpenRouter(access("openrouter", key)).languageModel(model),
};

export const languageModel = (
  provider: ProviderName,
  model: string,
  apiKey: string,
): LanguageModel => LANGUAGE_MODELS[provider](model, apiKey);

/** Only Google's: the column in the database is made for its vectors. */
export const googleEmbedding = (model: string, apiKey: string) =>
  createGoogle(access("google", apiKey)).embeddingModel(model);
