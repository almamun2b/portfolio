import "server-only";
import type {
  AssistantStatusDTO,
  ConversationDTO,
  QuestionDTO,
} from "@/lib/assistant/admin";
import type { Paginated } from "@/lib/dto";
import type { QuestionListParams } from "@/lib/schemas/assistant";
import { writeAudit } from "@/server/core/audit";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import { getChatModelIds, getModels } from "../ai-models/ai-models.reader";
import { syncKnowledge, type SyncOutcome } from "./assistant.indexing";
import { problemSchema, toConversationDTO, toQuestionDTO } from "./chat.model";
import * as chat from "./chat.repository";
import * as knowledge from "./knowledge.repository";

// What admins see and do. These reads are not cached: visitors change what
// they show with every question.

/** The period the numbers are about. Conversations are gone after 30 days anyway. */
const DAYS = 30;

export async function getAssistantStatus(): Promise<AssistantStatusDTO> {
  await requireAccess("assistant");
  const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000);
  const [vectors, index, sync, usage, models, { embedder }] = await Promise.all(
    [
      knowledge.hasVectors(),
      knowledge.countIndex(),
      knowledge.readSync(),
      chat.countUsage(since),
      getChatModelIds(),
      getModels(),
    ],
  );
  return {
    models,
    embedding: embedder?.id.replace(/@\d+$/, "") ?? null,
    vectors,
    ...index,
    waiting: vectors && embedder ? index.waiting : 0,
    running: sync.running,
    updatedAt: sync.finishedAt?.toISOString() ?? null,
    problem: problemSchema.parse(sync.result).problem ?? null,
    usage: { days: DAYS, ...usage },
  };
}

export async function listQuestions(
  params: QuestionListParams,
): Promise<Paginated<QuestionDTO>> {
  await requireAccess("assistant");
  const { rows, meta } = await chat.findTurnPage(params);
  return { data: rows.map(toQuestionDTO), meta };
}

export async function getConversation(
  id: string,
): Promise<ConversationDTO | null> {
  await requireAccess("assistant");
  const row = await chat.findConversationById(id);
  return row ? toConversationDTO(row) : null;
}

export async function deleteConversation(id: string): Promise<void> {
  const actor = await assertAccess("assistant");
  await transaction(async (tx) => {
    if (!(await chat.removeConversationById(id, tx)))
      throw AppError.notFound("That conversation no longer exists.");
    await writeAudit(
      {
        actorId: actor.id,
        action: "assistant.conversation.delete",
        targetType: "conversation",
        targetId: id,
      },
      tx,
    );
  });
}

/** Also while the assistant is off, to have the index ready before visitors come. */
export async function updateKnowledge(): Promise<SyncOutcome> {
  const actor = await assertAccess("assistant");
  await transaction((tx) =>
    writeAudit({ actorId: actor.id, action: "assistant.sync" }, tx),
  );
  return syncKnowledge();
}
