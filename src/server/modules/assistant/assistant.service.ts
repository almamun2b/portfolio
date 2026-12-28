import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { ChatStateDTO } from "@/lib/assistant/chat";
import { AppError } from "@/server/core/errors/app-error";
import { defer } from "@/server/core/defer";
import { logger } from "@/server/core/logger";
import { getChatModelIds, getModels } from "../ai-models/ai-models.reader";
import { getAssistantEnabled, getProfile } from "../content/profile.service";
import { streamAnswer } from "./assistant.answer";
import { countQuestion } from "./assistant.limits";
import { PROMPT_VERSION } from "./assistant.prompt";
import { syncIfEnabled } from "./assistant.indexing";
import { lastRunSchema, toTurnDTO } from "./chat.model";
import * as chat from "./chat.repository";
import * as knowledge from "./knowledge.repository";

// What visitors can do. There is no account: who may read or delete a
// conversation is decided by the token in an httpOnly cookie, and the browser
// never sends earlier messages, so it can't make up what the assistant said.

/** Counted from the last question. The privacy page says so too. */
export const KEEP_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Turns shown again when the window is opened later. */
const SHOWN = 30;
/** An index older than this is checked again at the next question, in case the daily job isn't set up. */
const STALE_MS = DAY_MS;
/** Documents that wait for the free quota get their next try after this long. */
const RETRY_MS = 10 * 60 * 1000;

/** The daily job may take 300 seconds (its route's `maxDuration`). */
const DAILY_SECONDS = 240;

const hashOf = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const newToken = () => randomBytes(32).toString("base64url");

export async function getChatState(
  token: string | undefined,
): Promise<ChatStateDTO> {
  const available =
    (await getAssistantEnabled()) && (await getChatModelIds()).length > 0;
  if (!available || !token) return { available, turns: [] };
  const conversation = await chat.findConversation(hashOf(token), SHOWN);
  return {
    available,
    // A question that failed was asked again, or given up.
    turns: (conversation?.turns ?? [])
      .map(toTurnDTO)
      .filter((turn) => turn.answer)
      .reverse(),
  };
}

/** Catches up after the answer, when something was missed. */
function keepFresh(): void {
  defer("assistant.keep_fresh", async () => {
    const { finishedAt, running, result } = await knowledge.readSync();
    const { waiting } = lastRunSchema.parse(result);
    const age = Date.now() - (finishedAt?.getTime() ?? 0);
    const due = age > STALE_MS || (waiting > 0 && age > RETRY_MS);
    if (due && !running) await syncIfEnabled();
    // Housekeeping without a cron job, like the rate limits.
    if (Math.random() < 0.05) await chat.removeExpired();
  });
}

/** Answers as a stream. The token is new when the visitor had none. */
export async function ask(
  question: string,
  token: string | undefined,
  signal: AbortSignal,
) {
  if (!(await getAssistantEnabled())) throw AppError.notFound("Not found.");
  const { chat: model, embedder } = await getModels();
  if (!model)
    throw AppError.unavailable("The assistant isn't available right now.");
  await countQuestion();

  const visitor = token ?? newToken();
  const tokenHash = hashOf(visitor);
  const [conversation, profile] = await Promise.all([
    token ? chat.findConversation(tokenHash, 4) : null,
    getProfile(),
  ]);
  const history = (conversation?.turns ?? [])
    .filter((turn) => turn.answer)
    .map(({ question, answer }) => ({ question, answer }))
    .reverse();
  const id = randomUUID();
  keepFresh();

  const stream = streamAnswer(
    id,
    {
      question,
      history,
      owner: { name: profile.name, shortName: profile.shortName },
      model,
      embedder,
      signal,
    },
    async ({ text, ...answer }) => {
      try {
        await chat.addTurn(
          tokenHash,
          new Date(Date.now() + KEEP_DAYS * DAY_MS),
          {
            ...answer,
            id,
            question,
            answer: text,
            sources: answer.sources.map((source) => ({ ...source })),
            contact: answer.contact && { ...answer.contact },
            promptVersion: PROMPT_VERSION,
          },
        );
      } catch (error) {
        // The visitor has the answer; only its record is lost.
        logger.error("assistant.save_failed", error);
      }
    },
  );
  return { stream, token: visitor };
}

export async function rateAnswer(
  token: string | undefined,
  turnId: string,
  rating: 1 | -1 | null,
): Promise<void> {
  if (!token || !(await chat.rateTurn(hashOf(token), turnId, rating)))
    throw AppError.notFound("That answer is gone.");
}

export async function forgetConversation(
  token: string | undefined,
): Promise<void> {
  if (token) await chat.removeConversation(hashOf(token));
}

/** The daily job: the index, and conversations whose time is up. */
export async function runDailyJob() {
  const { count } = await chat.removeExpired();
  const sync = await syncIfEnabled({ seconds: DAILY_SECONDS });
  return { removedConversations: count, sync: sync ?? { status: "off" } };
}
