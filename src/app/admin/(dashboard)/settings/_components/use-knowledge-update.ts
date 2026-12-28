"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import type { KnowledgeProgress, SyncStop } from "@/lib/assistant/admin";
import { updateKnowledgeAction } from "@/server/modules/assistant/assistant.actions";

/** Steps in a row that may bring nothing, before it is given up. */
const MAX_IDLE = 4;
/** A save starts an update too. Its end is awaited: so often, so many seconds apart. */
const MAX_BUSY = 40;
const BUSY_SECONDS = 5;

type Update =
  | { phase: "idle"; error?: string }
  | { phase: "working"; progress?: KnowledgeProgress }
  | { phase: "waiting"; progress: KnowledgeProgress; seconds: number };

/** Counts the seconds down, unless someone stops it. */
async function countDown(
  seconds: number,
  halted: () => boolean,
  onTick: (left: number) => void,
): Promise<void> {
  const until = Date.now() + seconds * 1000;
  while (!halted()) {
    const left = Math.ceil((until - Date.now()) / 1000);
    if (left <= 0) return;
    onTick(left);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

const canGoOn = ({ reason }: SyncStop) =>
  reason !== "day" && reason !== "error";

/**
 * Updates the assistant's knowledge step by step. The free quota gives so many
 * passages a minute, so a whole blog takes several: each step is one short
 * request, and between them the page waits for as long as Google asks.
 */
export function useKnowledgeUpdate() {
  const router = useRouter();
  const [update, setUpdate] = useState<Update>({ phase: "idle" });
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const work = async (signal: AbortSignal): Promise<string | undefined> => {
    let removed = 0;
    let best = -1;
    let idle = 0;
    let busy = 0;
    setUpdate({ phase: "working" });
    const halted = () => signal.aborted;
    while (!halted()) {
      const result = await updateKnowledgeAction(null, {});
      if (halted()) return;
      if (!result.ok) return result.error;
      if (result.data.status === "busy") {
        busy += 1;
        if (busy >= MAX_BUSY)
          return "Another update is still running. Look again in a few minutes.";
        await countDown(BUSY_SECONDS, halted, () => undefined);
        continue;
      }
      busy = 0;
      const { report } = result.data;
      const { stopped } = report;
      removed += report.removed;
      if (!report.waiting) {
        toast.success(
          `The knowledge is up to date: all ${String(report.documents)} documents are ready${removed ? `, ${String(removed)} removed` : ""}.`,
        );
        return;
      }
      idle = report.ready > best ? 0 : idle + 1;
      best = Math.max(best, report.ready);
      // The card says why it ended.
      if (!stopped || !canGoOn(stopped) || idle >= MAX_IDLE) return;
      if (stopped.retryIn)
        await countDown(stopped.retryIn, halted, (seconds) => {
          setUpdate({ phase: "waiting", progress: report, seconds });
        });
      if (!halted()) setUpdate({ phase: "working", progress: report });
    }
  };

  // Together, or the numbers from before the update would show for a moment.
  const end = (error?: string) => {
    startTransition(() => {
      router.refresh();
      setUpdate(error ? { phase: "idle", error } : { phase: "idle" });
    });
  };

  const start = async () => {
    const control = new AbortController();
    running.current = control;
    const error = await work(control.signal).catch(
      () =>
        "The connection was lost. Update again: it goes on where it stopped.",
    );
    if (!control.signal.aborted) end(error);
  };

  const stop = () => {
    running.current?.abort();
    end();
  };

  return { update, start: () => void start(), stop };
}
