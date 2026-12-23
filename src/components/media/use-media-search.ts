"use client";

import { useEffect, useState } from "react";
import type { MediaDTO, PaginationMeta } from "@/lib/dto";
import type { MediaKind } from "@/lib/media/rules";

const PER_PAGE = 20;
const TYPING_PAUSE_MS = 250;

interface Found {
  /** The search these results belong to. */
  key: string;
  items: MediaDTO[];
  meta: PaginationMeta | null;
  error: boolean;
}

/** Library files of one kind, read from /api/media while a dialog is open. */
export function useMediaSearch(kind: MediaKind) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [found, setFound] = useState<Found | null>(null);
  const key = new URLSearchParams({
    kind,
    // Private files can't be shown on the site.
    visibility: "PUBLIC",
    page: String(page),
    limit: String(PER_PAGE),
    searchTerm: query.trim(),
  }).toString();

  useEffect(() => {
    const abort = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/media?${key}`, {
          signal: abort.signal,
        });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as {
          data: MediaDTO[];
          meta: PaginationMeta;
        };
        setFound((before) => ({
          key,
          // "Show more" adds to the list; a new search starts over.
          items:
            body.meta.page > 1 && before
              ? [...before.items, ...body.data]
              : body.data,
          meta: body.meta,
          error: false,
        }));
      } catch {
        if (!abort.signal.aborted)
          setFound({ key, items: [], meta: null, error: true });
      }
    };
    const timer = setTimeout(() => void load(), TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [key]);

  return {
    query,
    search: (text: string) => {
      setQuery(text);
      setPage(1);
    },
    items: found?.items ?? [],
    /** Puts a file that was just uploaded in front. */
    add: (media: MediaDTO) => {
      setFound(
        (before) => before && { ...before, items: [media, ...before.items] },
      );
    },
    /** Shows a description that was just saved. */
    describe: (id: string, alt: string | null) => {
      setFound(
        (before) =>
          before && {
            ...before,
            items: before.items.map((item) =>
              item.id === id ? { ...item, alt } : item,
            ),
          },
      );
    },
    loading: found?.key !== key,
    error: found?.key === key && found.error,
    total: found?.meta?.total ?? 0,
    more:
      found?.meta && found.meta.page < found.meta.totalPage
        ? () => {
            setPage(page + 1);
          }
        : null,
  };
}
