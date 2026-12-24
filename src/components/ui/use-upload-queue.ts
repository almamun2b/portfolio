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
  /** It has its own row in the list, so the drop zone leaves it out. */
  listed?: boolean;
}

/** What a drop zone shows inside itself while files are on their way. */
export interface UploadProgress {
  /** 0 to 100, over all files. */
  percent: number;
  /** Which file of how many; left out for a single one. */
  current?: number;
  total?: number;
}

export type UploadFn = (
  file: File,
  tools: { signal: AbortSignal; onProgress: (percent: number) => void },
) => Promise<void>;

const isBusy = ({ status }: UploadItem) =>
  status === "waiting" || status === "uploading";

/** Progress and result of the files that were added together. */
function summarize(items: UploadItem[]): {
  uploading: UploadProgress | null;
  uploaded: string | null;
  failed: number;
} {
  const batch = items.filter((item) => !item.listed);
  const done = batch.filter((item) => item.status === "done");
  if (!batch.some(isBusy))
    return {
      uploading: null,
      uploaded: done[0]
        ? done.length === 1
          ? `${done[0].file.name} uploaded`
          : `${String(done.length)} files uploaded`
        : null,
      failed: batch.length - done.length,
    };
  const moving = batch.filter((item) => item.status !== "failed");
  // Saving comes after, so a file counts as soon as it is all sent.
  const sent = moving.filter(({ percent }) => percent >= 100);
  const sum = moving.reduce((total, { percent }) => total + percent, 0);
  return {
    uploading: {
      percent: Math.round(sum / moving.length),
      ...(moving.length > 1
        ? {
            current: Math.min(sent.length + 1, moving.length),
            total: moving.length,
          }
        : {}),
    },
    uploaded: null,
    failed: 0,
  };
}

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
    busy: items.some(isBusy),
    /** Progress and result: spread them on the <FileDropzone>. */
    zone: summarize(items),
    add: (files: File[]) => {
      setItems((current) => [
        // A new round: what arrived is done with, failures stay to retry.
        ...current
          .filter((item) => item.status !== "done")
          .map((item) => ({ ...item, listed: true })),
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
        // The error stays: its row keeps that height while it tries again.
        current.map((item) =>
          item.id === id
            ? { ...item, status: "waiting", percent: 0, listed: true }
            : item,
        ),
      );
    },
    /** Stops every file the drop zone is still sending. */
    cancel: () => {
      const stopped = items.filter((item) => isBusy(item) && !item.listed);
      for (const { id } of stopped) running.current.get(id)?.abort();
      setItems((current) =>
        current.filter((item) => !stopped.some(({ id }) => id === item.id)),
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
