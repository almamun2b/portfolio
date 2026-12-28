import "server-only";
import { streamText } from "ai";
import type { ModelCheckDTO } from "@/lib/assistant/admin";
import { splitModelId } from "@/lib/assistant/models";
import { problemOf } from "@/server/core/ai/problem";
import { AppError } from "@/server/core/errors/app-error";
import { getModelForTest } from "../ai-models/ai-models.service";
import { getProfile } from "../content/profile.service";
import { ANSWER_SETTINGS } from "./assistant.answer";
import { buildInstructions, buildMessages, TOOLS } from "./assistant.prompt";

const LIMIT_MS = 30_000;

/**
 * Asks one model a small question, exactly the way a visitor's is asked: if
 * this works, the assistant works with it. Nothing is stored or counted.
 */
export async function testModel(id: string): Promise<ModelCheckDTO> {
  const model = await getModelForTest(id);
  const { name, shortName } = await getProfile();
  const started = performance.now();
  const since = () => Math.round(performance.now() - started);
  let firstWordMs: number | null = null;
  let text = "";
  try {
    const result = streamText({
      ...ANSWER_SETTINGS,
      model,
      instructions: buildInstructions({ name, shortName }),
      messages: buildMessages(
        "Say hello in one short sentence.",
        [],
        [],
        new Date().toISOString().slice(0, 10),
      ),
      tools: TOOLS,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(LIMIT_MS),
      onError: () => undefined,
    });
    for await (const part of result.stream) {
      if (part.type === "text-delta" && part.text) {
        firstWordMs ??= since();
        text += part.text;
      } else if (part.type === "error") throw part.error;
      else if (part.type === "abort")
        throw new Error("It said nothing in time.");
    }
    if (!text.trim()) throw new Error("It answered without a word.");
  } catch (error) {
    const [provider] = splitModelId(id) ?? [];
    throw AppError.unavailable(
      provider ? problemOf(error, provider) : "The model didn't answer.",
    );
  }
  return {
    text: text.trim().slice(0, 300),
    firstWordMs: firstWordMs ?? since(),
    totalMs: since(),
  };
}
