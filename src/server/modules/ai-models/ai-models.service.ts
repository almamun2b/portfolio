import "server-only";
import {
  PROVIDER_INFO,
  splitModelId,
  type AiModelsDTO,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import type { AiModelsInput } from "@/lib/schemas/ai-models";
import { listModels } from "@/server/core/ai/catalogue";
import type { ChatModel } from "@/server/core/ai/fallback";
import { createChatModel } from "@/server/core/ai/models";
import { problemOf } from "@/server/core/ai/problem";
import { writeAudit } from "@/server/core/audit";
import { AppError } from "@/server/core/errors/app-error";
import { seal } from "@/server/core/secret-box";
import { transaction } from "@/server/core/transaction";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import * as settings from "../settings/settings.repository";
import {
  keyRow,
  readKeys,
  readModels,
  readUsableKeys,
  toKeyDTO,
} from "./ai-models.model";

// Settings › AI models: which models the assistant uses, and the keys for
// them. A change counts from the next question on (ai-models.reader.ts).

/** For the settings page. Never a key, only which ones there are. */
export async function getAiModels(): Promise<AiModelsDTO> {
  await requireAccess("assistant");
  const [models, keys] = await Promise.all([readModels(), readKeys()]);
  return { ...models, keys: keys.map(toKeyDTO) };
}

export async function updateAiModels(input: AiModelsInput): Promise<void> {
  const actor = await assertAccess("assistant");
  const { mainModel, firstBackup, secondBackup, dailyLimit } = input;
  const models = [mainModel, firstBackup, secondBackup].filter(Boolean);
  await transaction(async (tx) => {
    await settings.write("aiModels", { models, dailyLimit }, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "assistant.models.update",
        targetType: "settings",
        targetId: "aiModels",
        metadata: { models, dailyLimit },
      },
      tx,
    );
  });
}

export async function saveAiKey(
  provider: ProviderName,
  apiKey: string,
): Promise<void> {
  const actor = await assertAccess("assistant");
  const stored = {
    sealed: seal(apiKey, keyRow(provider)),
    end: apiKey.slice(-4),
  };
  await transaction(async (tx) => {
    await settings.write(keyRow(provider), stored, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "assistant.key.save",
        targetType: "settings",
        targetId: provider,
      },
      tx,
    );
  });
}

export async function deleteAiKey(provider: ProviderName): Promise<void> {
  const actor = await assertAccess("assistant");
  await transaction(async (tx) => {
    if (!(await settings.remove(keyRow(provider), tx)))
      throw AppError.notFound("There is no key any more.");
    await writeAudit(
      {
        actorId: actor.id,
        action: "assistant.key.delete",
        targetType: "settings",
        targetId: provider,
      },
      tx,
    );
  });
}

/** Everything a company offers today, for the list of models. */
export async function listAiModels(
  provider: ProviderName,
): Promise<ModelChoice[]> {
  await assertAccess("assistant");
  const { [provider]: key } = await readUsableKeys();
  // OpenRouter shows its list to everyone.
  if (!key && provider !== "openrouter")
    throw AppError.badRequest(
      `Save a key for ${PROVIDER_INFO[provider].label} first.`,
    );
  try {
    return await listModels(provider, key);
  } catch (error) {
    throw AppError.unavailable(problemOf(error, provider));
  }
}

/** One model on its own, without the others that would step in for it. */
export async function getModelForTest(id: string): Promise<ChatModel> {
  await assertAccess("assistant");
  const model = createChatModel([id], await readUsableKeys());
  if (model) return model;
  const [provider] = splitModelId(id) ?? [];
  throw AppError.badRequest(
    provider
      ? `Save a key for ${PROVIDER_INFO[provider].label} first.`
      : "Choose a model from the list.",
  );
}
