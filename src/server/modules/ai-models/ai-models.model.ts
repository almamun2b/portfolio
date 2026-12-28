import "server-only";
import {
  PROVIDERS,
  type AiKeyDTO,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import {
  aiModelListSchema,
  aiModelsSchema,
  storedKeySchema,
  type AiModels,
} from "@/lib/schemas/ai-models";
import type { Keys } from "@/server/core/ai/models";
import { unseal } from "@/server/core/secret-box";
import type { Tx } from "@/server/core/transaction";
import * as settings from "../settings/settings.repository";

// The models and the keys are rows of SiteSetting. They are read for every
// question and never cached, so that a key, sealed or not, exists only in the
// database and for a moment in the memory of the server.

export const keyRow = (provider: ProviderName) => `aiKey.${provider}` as const;

/** A key with what the admin may see of it. */
interface StoredKey extends AiKeyDTO {
  key: string | null;
}

export async function readModels(tx?: Tx): Promise<AiModels> {
  return aiModelsSchema.parse(await settings.read("aiModels", tx));
}

/** The models to choose from: the list we start with until the owner changes it. */
export async function readModelList(tx?: Tx): Promise<ModelChoice[]> {
  return aiModelListSchema.parse(await settings.read("aiModelList", tx));
}

export async function readKeys(): Promise<StoredKey[]> {
  const rows = await settings.readMany(PROVIDERS.map(keyRow));
  return PROVIDERS.map((provider) => {
    const row = rows.find(({ key }) => key === keyRow(provider));
    const stored = storedKeySchema.safeParse(row?.value);
    if (!row || !stored.success)
      return { provider, state: "none", end: null, savedAt: null, key: null };
    const key = unseal(stored.data.sealed, keyRow(provider));
    return {
      provider,
      state: key ? "saved" : "unreadable",
      end: stored.data.end,
      savedAt: row.updatedAt.toISOString(),
      key,
    };
  });
}

export async function readUsableKeys(): Promise<Keys> {
  const keys = await readKeys();
  return Object.fromEntries(
    keys.flatMap(({ provider, key }) => (key ? [[provider, key]] : [])),
  );
}

export const toKeyDTO = ({
  provider,
  state,
  end,
  savedAt,
}: StoredKey): AiKeyDTO => ({ provider, state, end, savedAt });
