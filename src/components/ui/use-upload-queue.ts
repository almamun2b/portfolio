"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

export interface UploadItem {
  /** Unique per file, so two files with one name don't share progress. */
  id: string;
  file: File;
  status: "waiting" | "uploading" | "done" | "failed";
  /** 0 to 100. */
  percent: number;
  error?: string;
}

export type UploadFn = (
  file: File,
  tools: { signal: AbortSignal; onProgress: (percent: number) => void },
) => Promise<void>;

/**
 * Runs uploads a few at a time, with progress, cancel and retry. `upload`
 * rejects with an Error whose message can be shown to the user.
 */
export function useUploadQueue(
  upload: UploadFn,
  { concurrency = 3 }: { concurrency?: number } = {},
) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const running = useRef(new Map<string, AbortController>());

  const patch = (id: string, change: Partial<UploadItem>) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...change } : item)),
    );
  };

  const run = useEffectEvent((item: UploadItem) => {
    const abort = new AbortController();
    running.current.set(item.id, abort);
    patch(item.id, { status: "uploading", percent: 0 });
    upload(item.file, {
      signal: abort.signal,
      onProgress: (percent) => {
        patch(item.id, { percent: Math.round(percent) });
      },
    })
      .then(
        () => {
          patch(item.id, { status: "done", percent: 100 });
        },
        (error: unknown) => {
          // A cancelled item was removed from the list already.
          if (abort.signal.aborted) return;
          patch(item.id, {
            status: "failed",
            error:
              error instanceof Error ? error.message : "The upload failed.",
          });
        },
      )
      .finally(() => {
        running.current.delete(item.id);
      });
  });

  useEffect(() => {
    const free = concurrency - running.current.size;
    items
      .filter(
        (item) => item.status === "waiting" && !running.current.has(item.id),
      )
      .slice(0, Math.max(0, free))
      .forEach((item) => {
        run(item);
      });
  }, [items, concurrency]);

  // Leaving the page stops what is still being sent.
  useEffect(() => {
    const controllers = running.current;
    return () => {
      controllers.forEach((controller) => {
        controller.abort();
      });
    };
  }, []);

  return {
    items,
    busy: items.some(
      (item) => item.status === "waiting" || item.status === "uploading",
    ),
    add: (files: File[]) => {
      setItems((current) => [
        ...current,
        ...files.map((file) => ({
          id: crypto.randomUUID(),
          file,
          status: "waiting" as const,
          percent: 0,
        })),
      ]);
    },
    retry: (id: string) => {
      setItems((current) =>
        current.map(({ error: _error, ...item }) =>
          item.id === id ? { ...item, status: "waiting", percent: 0 } : item,
        ),
      );
    },
    /** Takes a file off the list, stopping its upload if it is running. */
    remove: (id: string) => {
      running.current.get(id)?.abort();
      setItems((current) => current.filter((item) => item.id !== id));
    },
    clear: () => {
      setItems((current) => current.filter((item) => item.status !== "done"));
    },
  };
}
