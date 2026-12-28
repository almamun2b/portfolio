import "server-only";
import { APICallError } from "ai";
import { z } from "zod";
import {
  isPaid,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { addressOf } from "./providers";

// The list of models each company offers right now, so that a new one can be
// chosen in Settings without a change to the code.

interface Found {
  name: string;
  label?: string;
  /** Only where the company says what it costs; else isPaid() does. */
  paid?: boolean;
}

interface Catalogue {
  path: string;
  headers: (key: string) => Record<string, string>;
  read: (body: unknown) => Found[];
  /** Offered when the company has no list at that address (any more). */
  otherwise?: readonly string[];
}

const bearer = (key: string) => ({ Authorization: `Bearer ${key}` });

const named = z.object({ data: z.array(z.object({ id: z.string() })) });
const readNamed = (body: unknown): Found[] =>
  named.parse(body).data.map(({ id }) => ({ name: id }));
/** A list for everything a company does: pictures, sound, checks, … */
const NOT_CHAT =
  /audio|realtime|image|tts|transcribe|speech|whisper|live|embed|moderation|guard|search|instruct|codex|computer|robotics|translate|sora|orpheus|banana|omni|decision/i;

const CATALOGUES: Record<ProviderName, Catalogue> = {
  openai: {
    path: "/models",
    headers: bearer,
    read: (body) =>
      readNamed(body).filter(({ name }) => /^(?:gpt|chatgpt|o\d)/.test(name)),
  },
  anthropic: {
    path: "/models?limit=1000",
    headers: (key) => ({
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    }),
    read: (body) =>
      z
        .object({
          data: z.array(
            z.object({ id: z.string(), display_name: z.string().optional() }),
          ),
        })
        .parse(body)
        .data.map(({ id, display_name }) => ({
          name: id,
          label: display_name,
        })),
  },
  google: {
    path: "/models?pageSize=1000",
    headers: (key) => ({ "x-goog-api-key": key }),
    read: (body) =>
      z
        .object({
          models: z.array(
            z.object({
              name: z.string(),
              displayName: z.string().optional(),
              supportedGenerationMethods: z.array(z.string()).default([]),
            }),
          ),
        })
        .parse(body)
        .models.filter((model) =>
          model.supportedGenerationMethods.includes("generateContent"),
        )
        .map(({ name, displayName }) => ({
          name: name.replace(/^models\//, ""),
          label: displayName,
        })),
  },
  deepseek: { path: "/models", headers: bearer, read: readNamed },
  alibaba: {
    path: "/models",
    headers: bearer,
    // It also writes videos, reads scans, and does sums.
    read: (body) =>
      readNamed(body).filter(({ name }) => !/wan|ocr|-mt|math|asr/.test(name)),
    // Its documentation doesn't mention the list.
    otherwise: [
      "qwen4-max",
      "qwen3.8-max",
      "qwen3.8-flash",
      "qwen3.7-max",
      "qwen3.7-plus",
      "qwen3.7-flash",
      "qwen-plus",
      "qwen-flash",
    ],
  },
  groq: {
    path: "/models",
    headers: bearer,
    read: readNamed,
  },
  openrouter: {
    path: "/models",
    headers: bearer,
    read: (body) =>
      z
        .object({
          data: z.array(
            z.object({
              id: z.string(),
              name: z.string().optional(),
              pricing: z.object({
                prompt: z.coerce.number(),
                completion: z.coerce.number(),
              }),
              architecture: z.object({
                output_modalities: z.array(z.string()),
              }),
              supported_parameters: z.array(z.string()).nullish(),
            }),
          ),
        })
        .parse(body)
        .data.filter(
          ({ architecture, supported_parameters }) =>
            architecture.output_modalities.join() === "text" &&
            // Without tools it can't open the contact form.
            supported_parameters?.includes("tools"),
        )
        .map(({ id, name, pricing }) => ({
          name: id,
          label: name,
          paid: pricing.prompt !== 0 || pricing.completion !== 0,
        })),
  },
};

async function find(provider: ProviderName, key?: string): Promise<Found[]> {
  const { path, headers, read, otherwise } = CATALOGUES[provider];
  const url = addressOf(provider) + path;
  const response = await fetch(url, {
    headers: key ? headers(key) : {},
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (response.status === 404 && otherwise)
    return otherwise.map((name) => ({ name }));
  if (!response.ok)
    throw new APICallError({
      message: `Status ${String(response.status)}`,
      url,
      requestBodyValues: {},
      statusCode: response.status,
    });
  return read(await response.json());
}

/** Throws what the company answers, for problemOf(). */
export async function listModels(
  provider: ProviderName,
  key?: string,
): Promise<ModelChoice[]> {
  return (await find(provider, key))
    .filter(({ name }) => provider === "openrouter" || !NOT_CHAT.test(name))
    .map(({ name, label, paid }) => {
      const id = `${provider}:${name}`;
      return { id, label: label ?? name, paid: paid ?? isPaid(id) };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}
