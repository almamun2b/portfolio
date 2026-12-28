import { z } from "zod";
import {
  DEFAULT_DAILY_LIMIT,
  DEFAULT_MODELS,
  MODELS,
  PROVIDERS,
  splitModelId,
} from "@/lib/assistant/models";

// Settings › AI models: which model answers, and the keys.

const modelIdSchema = z
  .string()
  .trim()
  .max(200)
  .refine(
    (id) => splitModelId(id) !== null && !/\s/.test(id),
    "Choose a model from the list.",
  );
/** What the list sends for "No backup". */
export const NO_MODEL = "none";
const backup = z
  .union([z.literal(["", NO_MODEL]), modelIdSchema])
  .optional()
  .transform((id) => (id === undefined || id === NO_MODEL ? "" : id));

export const updateAiModelsSchema = z
  .object({
    mainModel: modelIdSchema,
    firstBackup: backup,
    secondBackup: backup,
    dailyLimit: z.coerce
      .number("Write a number.")
      .int("Write a whole number.")
      .min(1, "At least 1. To stop all answers, turn the assistant off.")
      .max(100_000, "At most 100,000."),
  })
  .superRefine(({ mainModel, firstBackup, secondBackup }, context) => {
    const twice = "This model is already chosen above.";
    if (firstBackup && firstBackup === mainModel)
      context.addIssue({
        code: "custom",
        path: ["firstBackup"],
        message: twice,
      });
    if (
      secondBackup &&
      (secondBackup === mainModel || secondBackup === firstBackup)
    )
      context.addIssue({
        code: "custom",
        path: ["secondBackup"],
        message: twice,
      });
  });
export type AiModelsInput = z.output<typeof updateAiModelsSchema>;

/** What is stored. One that can't be read counts as "nothing chosen yet". */
export const aiModelsSchema = z
  .object({
    models: z.array(modelIdSchema).min(1).max(3),
    dailyLimit: z.number().int().min(1),
  })
  .catch({ models: DEFAULT_MODELS, dailyLimit: DEFAULT_DAILY_LIMIT });
export type AiModels = z.output<typeof aiModelsSchema>;

const modelChoiceSchema = z.object({
  id: modelIdSchema,
  label: z.string().trim().min(1).max(200),
  paid: z.boolean(),
  about: z.string().max(200).optional(),
});
/** More than any company offers. */
export const LONGEST_LIST = 1000;

export const addAiModelsSchema = z.object({
  models: z
    .array(modelChoiceSchema)
    .min(1, "Choose at least one model.")
    .max(LONGEST_LIST, "Choose fewer models at a time."),
});
export const removeAiModelSchema = z.object({ model: modelIdSchema });

/** The owner's list as it is stored. What can't be read any more is left out. */
export const aiModelListSchema = z
  .array(z.unknown())
  .transform((rows) =>
    rows.flatMap((row) => modelChoiceSchema.safeParse(row).data ?? []),
  )
  .catch([...MODELS]);

export const aiProviderSchema = z.object({ provider: z.enum(PROVIDERS) });

export const saveAiKeySchema = aiProviderSchema.extend({
  apiKey: z
    .string()
    .trim()
    .min(1, "Paste the key here.")
    .min(16, "That is too short for a key. Copy all of it.")
    .max(500, "That is too long for a key.")
    // Only what an HTTP header can carry.
    .regex(/^[\x21-\x7e]+$/, "A key has no spaces or special letters in it."),
});

/** A key as it is stored: sealed, with what may be shown of it. */
export const storedKeySchema = z.object({
  sealed: z.string(),
  end: z.string(),
});

export const testModelSchema = z.object({ model: modelIdSchema });
