// The companies and models the assistant can work with, for Settings › AI
// models and for the server. A new company is an entry in PROVIDERS and
// PROVIDER_INFO here, and one in src/server/core/ai/providers.ts.

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "groq",
  "openrouter",
] as const;
export type ProviderName = (typeof PROVIDERS)[number];

export const PROVIDER_INFO: Record<
  ProviderName,
  {
    label: string;
    maker: string;
    keyUrl: string;
    /** What it does with what it gets: linked on the privacy page. */
    policyUrl: string;
    hint: string;
  }
> = {
  openai: {
    label: "OpenAI (ChatGPT)",
    maker: "OpenAI",
    keyUrl: "https://platform.openai.com/api-keys",
    policyUrl: "https://openai.com/enterprise-privacy/",
    hint: "Paid by use. A ChatGPT subscription doesn't include it.",
  },
  anthropic: {
    label: "Anthropic (Claude)",
    maker: "Anthropic",
    keyUrl: "https://platform.claude.com/settings/keys",
    policyUrl: "https://www.anthropic.com/legal/privacy",
    hint: "Paid by use. A Claude subscription doesn't include it.",
  },
  google: {
    label: "Google Gemini",
    maker: "Google",
    keyUrl: "https://aistudio.google.com/apikey",
    policyUrl: "https://ai.google.dev/gemini-api/terms",
    hint: "Has a free quota. Finding pages by meaning also needs this key, whichever model answers.",
  },
  groq: {
    label: "Groq",
    maker: "Groq",
    keyUrl: "https://console.groq.com/keys",
    policyUrl: "https://groq.com/privacy-policy",
    hint: "Very fast open models, with a free plan.",
  },
  openrouter: {
    label: "OpenRouter",
    maker: "OpenRouter",
    keyUrl: "https://openrouter.ai/settings/keys",
    policyUrl: "https://openrouter.ai/privacy",
    hint: "One key for hundreds of models, many of them free. Free ones share 50 questions a day.",
  },
};

export interface ModelChoice {
  /** "provider:model". The model's own name may have more colons in it. */
  id: string;
  label: string;
  /** Undefined when the company's list doesn't say. */
  paid?: boolean;
  about?: string;
}

/** The list to start from. Any other model can be added by its name in Settings. */
export const MODELS: readonly ModelChoice[] = [
  {
    id: "openai:gpt-6.2-sol",
    label: "GPT-6.2 Sol",
    paid: true,
    about: "ChatGPT's strong all-round model",
  },
  {
    id: "openai:gpt-6-luna",
    label: "GPT-6 Luna",
    paid: true,
    about: "ChatGPT's small, cheap model",
  },
  {
    id: "anthropic:claude-sonnet-5-6",
    label: "Claude Sonnet 5.6",
    paid: true,
    about: "Careful, well-written answers",
  },
  {
    id: "anthropic:claude-haiku-5-5",
    label: "Claude Haiku 5.5",
    paid: true,
    about: "Claude's small, cheap model",
  },
  {
    id: "google:gemini-4-neon",
    label: "Gemini 4 Neon",
    paid: true,
    about: "Google's strong model",
  },
  {
    id: "google:gemini-4-argon",
    label: "Gemini 4 Argon",
    paid: true,
    about: "Google's most expensive of these",
  },
  {
    id: "openrouter:x-ai/grok-4.7",
    label: "Grok 4.7",
    paid: true,
    about: "xAI's model",
  },
  {
    id: "openrouter:deepseek/deepseek-v4.1-flash",
    label: "DeepSeek V4.1 Flash",
    paid: true,
    about: "Very cheap",
  },
  {
    id: "openrouter:mistralai/mistral-large-4-0",
    label: "Mistral Large 4",
    paid: true,
    about: "Made in Europe",
  },
  {
    id: "google:gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    paid: false,
    about: "Fast; the assistant was built with it",
  },
  {
    id: "google:gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    paid: false,
    about: "Stronger, with a smaller free quota",
  },
  {
    id: "google:gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    paid: false,
    about: "Newest with a free quota",
  },
  {
    id: "groq:openai/gpt-oss-120b",
    label: "GPT-OSS 120B",
    paid: false,
    about: "OpenAI's open model, very fast",
  },
  {
    id: "groq:openai/gpt-oss-20b",
    label: "GPT-OSS 20B",
    paid: false,
    about: "Its smaller, faster brother",
  },
  {
    id: "openrouter:z-ai/glm-5.3:free",
    label: "GLM 5.3",
    paid: false,
    about: "Z.ai's open model",
  },
  {
    id: "openrouter:nvidia/nemotron-3-ultra-550b-a55b:free",
    label: "Nemotron 3 Ultra",
    paid: false,
    about: "NVIDIA's largest open model",
  },
  {
    id: "openrouter:google/gemma-4-31b-it:free",
    label: "Gemma 4 31B",
    paid: false,
    about: "Google's open model",
  },
  {
    id: "openrouter:prime-intellect/intellect-4:free",
    label: "INTELLECT-4",
    paid: false,
    about: "Prime Intellect's open model",
  },
  {
    id: "openrouter:openrouter/free",
    label: "Any free model",
    paid: false,
    about: "OpenRouter picks one that is not busy",
  },
];

/** What works until a choice is saved, as soon as one of the two has a key. */
export const DEFAULT_MODELS = [
  "google:gemini-3.5-flash-lite",
  "openrouter:openrouter/free",
];
export const DEFAULT_DAILY_LIMIT = 300;

export const isProvider = (value: string): value is ProviderName =>
  (PROVIDERS as readonly string[]).includes(value);

/** "openrouter:maker/model:free" is OpenRouter's "maker/model:free". Null for a company nobody knows. */
export function splitModelId(id: string): [ProviderName, string] | null {
  const at = id.indexOf(":");
  const provider = id.slice(0, at);
  const model = id.slice(at + 1);
  return at > 0 && model && isProvider(provider) ? [provider, model] : null;
}

/** "Gemini 3.5 Flash-Lite (Google)": which model it is and who gets the questions. */
export function modelName(id: string): string {
  const [provider, model] = splitModelId(id) ?? [];
  if (!provider) return id;
  const known = MODELS.find((choice) => choice.id === id);
  return `${known?.label ?? model ?? id} (${PROVIDER_INFO[provider].maker})`;
}

/** What Settings shows of a key: never the key itself. */
export interface AiKeyDTO {
  provider: ProviderName;
  /** `unreadable`: AUTH_SECRET is another one than when it was saved. */
  state: "none" | "saved" | "unreadable";
  /** Its last four characters, to tell two keys apart. */
  end: string | null;
  savedAt: string | null;
}

export interface AiModelsDTO {
  /** The main model first, then those that step in for it. */
  models: string[];
  /** Questions a day, from all visitors together. */
  dailyLimit: number;
  keys: AiKeyDTO[];
}
