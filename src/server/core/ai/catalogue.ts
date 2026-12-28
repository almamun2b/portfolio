import "server-only";
import { APICallError } from "ai";
import { z } from "zod";
import type { ModelChoice, ProviderName } from "@/lib/assistant/models";
import { addressOf } from "./providers";

// The list of models each company offers right now, so that a new one can be
// chosen in Settings without a change to the code.

interface Found {
  name: string;
  label?: string;
  paid?: boolean;
}

interface Catalogue {
  path: string;
  headers: (key: string) => Record<string, string>;
  read: (body: unknown) => Found[];
}

const bearer = (key: string) => ({ Authorization: `Bearer ${key}` });

const named = z.object({ data: z.array(z.object({ id: z.string() })) });
/** A list for everything a company does: pictures, sound, checks, … */
const NOT_CHAT =
  /audio|realtime|image|tts|transcribe|speech|whisper|live|embed|moderation|guard|search|instruct|codex|computer|robotics|translate|sora|orpheus|banana|omni|decision/i;

const CATALOGUES: Record<ProviderName, Catalogue> = {
  openai: {
    path: "/models",
    headers: bearer,
    read: (body) =>
      named
        .parse(body)
        .data.filter(({ id }) => /^(?:gpt|chatgpt|o\d)/.test(id))
        .map(({ id }) => ({ name: id })),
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
  groq: {
    path: "/models",
    headers: bearer,
    read: (body) => named.parse(body).data.map(({ id }) => ({ name: id })),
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

/** Throws what the company answers, for problemOf(). */
export async function listModels(
  provider: ProviderName,
  key?: string,
): Promise<ModelChoice[]> {
  const { path, headers, read } = CATALOGUES[provider];
  const url = addressOf(provider) + path;
  const response = await fetch(url, {
    headers: key ? headers(key) : {},
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!response.ok)
    throw new APICallError({
      message: `Status ${String(response.status)}`,
      url,
      requestBodyValues: {},
      statusCode: response.status,
    });
  return read(await response.json())
    .filter(({ name }) => provider === "openrouter" || !NOT_CHAT.test(name))
    .map(({ name, label, paid }) => ({
      id: `${provider}:${name}`,
      label: label ?? name,
      paid,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
