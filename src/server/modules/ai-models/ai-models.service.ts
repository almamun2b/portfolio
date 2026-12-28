import "server-only";
import {
  isPaid,
  MODELS,
  PROVIDER_INFO,
  splitModelId,
  type AiModelsDTO,
  type ModelChoice,
  type ProviderName,
} from "@/lib/assistant/models";
import { LONGEST_LIST, type AiModelsInput } from "@/lib/schemas/ai-models";
import { listModels } from "@/server/core/ai/catalogue";
import type { ChatModel } from "@/server/core/ai/fallback";
import { createChatModel } from "@/server/core/ai/models";
import { problemOf } from "@/server/core/ai/problem";
import { writeAudit } from "@/server/core/audit";
import { AppError } from "@/server/core/errors/app-error";
import { seal } from "@/server/core/secret-box";
import { transaction, type Tx } from "@/server/core/transaction";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import * as settings from "../settings/settings.repository";
import {
  keyRow,
  readKeys,
  readModelList,
  readModels,
  readUsableKeys,
  toKeyDTO,
} from "./ai-models.model";

// Settings › AI models: which models the assistant uses, and the keys for
// them. A change counts from the next question on (ai-models.reader.ts).

/** For the settings page. Never a key, only which ones there are. */
export async function getAiModels(): Promise<AiModelsDTO> {
  await requireAccess("assistant");
  const [models, list, keys] = await Promise.all([
    readModels(),
    readModelList(),
    readKeys(),
  ]);
  return { ...models, list, keys: keys.map(toKeyDTO) };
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

/** Everything the list has to say about a model comes from us where we know it. */
function described(model: ModelChoice): ModelChoice {
  const known = MODELS.find(({ id }) => id === model.id);
  if (known) return known;
  // Only OpenRouter's list says what its models cost.
  const [provider] = splitModelId(model.id) ?? [];
  return provider === "openrouter"
    ? model
    : { ...model, paid: isPaid(model.id) };
}

/** Changes the list with nobody else changing it at the same time. */
async function changeList(
  action: "assistant.model.add" | "assistant.model.remove",
  ids: string[],
  change: (list: ModelChoice[], tx: Tx) => Promise<ModelChoice[]>,
): Promise<void> {
  const actor = await assertAccess("assistant");
  await transaction(async (tx) => {
    await settings.lock("aiModelList", tx);
    const list = await change(await readModelList(tx), tx);
    await settings.write(
      "aiModelList",
      list.map((model) => ({ ...model })),
      tx,
    );
    await writeAudit(
      {
        actorId: actor.id,
        action,
        targetType: "settings",
        targetId: "aiModelList",
        metadata: { models: ids.slice(0, 50), count: ids.length },
      },
      tx,
    );
  });
}

/** Puts models on the owner's list. One that is there already stays as it is. */
export async function addAiModels(models: ModelChoice[]): Promise<void> {
  await changeList(
    "assistant.model.add",
    models.map(({ id }) => id),
    (list) => {
      const all = new Map(
        [...models.map(described), ...list].map((model) => [model.id, model]),
      );
      if (all.size > LONGEST_LIST)
        throw AppError.badRequest(
          `Your list can hold ${String(LONGEST_LIST)} models. Remove some first.`,
        );
      return Promise.resolve([...all.values()]);
    },
  );
}

export async function removeAiModel(id: string): Promise<void> {
  await changeList("assistant.model.remove", [id], async (list, tx) => {
    const { models } = await readModels(tx);
    if (models.includes(id))
      throw AppError.conflict(
        "The assistant uses this model. Choose another one first, and save.",
      );
    if (!list.some((model) => model.id === id))
      throw AppError.notFound("This model is not on your list any more.");
    return list.filter((model) => model.id !== id);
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
