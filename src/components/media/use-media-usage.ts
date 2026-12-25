"use client";

import { useEffect, useState } from "react";
import type { MediaDetailDTO } from "@/lib/dto";

/** In how many places a file is shown, asked once it matters; null until it is known. */
export function useMediaUsage(id: string, wanted: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!wanted) return;
    const abort = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/media/${id}`, {
          signal: abort.signal,
        });
        if (!response.ok) return;
        const { data } = (await response.json()) as { data: MediaDetailDTO };
        setCount(data.usage.length);
      } catch {
        // The warning is shown without a number then.
      }
    };
    void load();
    return () => {
      abort.abort();
    };
  }, [id, wanted]);
  return count;
}
