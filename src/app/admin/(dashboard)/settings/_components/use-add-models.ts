"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import type { ModelChoice } from "@/lib/assistant/models";
import { addAiModelsAction } from "@/server/modules/ai-models/ai-models.actions";

/** Saves models on the owner's list and brings the page up to date. */
export function useAddModels(onAdded: () => void) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [adding, startAdding] = useTransition();

  const add = (models: ModelChoice[]) => {
    setError(null);
    startAdding(async () => {
      const result = await addAiModelsAction(null, { models }).catch(() => ({
        ok: false as const,
        error: "The connection was lost. Try again.",
      }));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const [first] = models;
      toast.success(
        `${models.length === 1 && first ? first.label : `${String(models.length)} models`} added. You can choose ${models.length === 1 ? "it" : "them"} above now.`,
      );
      onAdded();
      router.refresh();
    });
  };
  return { add, adding, error, setError };
}
