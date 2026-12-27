import "server-only";
import { createGoogle } from "@ai-sdk/google";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { env } from "@/env";

// The companies whose models can be used. Another one is an entry here, its
// name in the model settings of src/env.ts, and its key.

export const PROVIDERS = {
  google: {
    label: "Google Gemini",
    keyName: "GOOGLE_GENERATIVE_AI_API_KEY",
    key: () => env.GOOGLE_GENERATIVE_AI_API_KEY,
    create: () =>
      createGoogle({
        apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
        baseURL: env.GOOGLE_GENERATIVE_AI_BASE_URL,
      }),
  },
  openrouter: {
    label: "OpenRouter",
    keyName: "OPENROUTER_API_KEY",
    key: () => env.OPENROUTER_API_KEY,
    create: () =>
      createOpenRouter({
        apiKey: env.OPENROUTER_API_KEY,
        baseURL: env.OPENROUTER_BASE_URL,
      }),
  },
} as const;

export type ProviderName = keyof typeof PROVIDERS;

/** "openrouter:maker/model:free" is OpenRouter's "maker/model:free". */
export function splitModelId(id: string): [ProviderName, string] {
  const at = id.indexOf(":");
  // src/env.ts lets no other provider through.
  return [id.slice(0, at) as ProviderName, id.slice(at + 1)];
}

export const hasKey = (id: string): boolean =>
  Boolean(PROVIDERS[splitModelId(id)[0]].key());
