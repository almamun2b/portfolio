"use client";

import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { clearedIntent, nextIntent, type UrlIntent } from "@/lib/url-intent";

// Shared by every control of the page: the search has to know what the filter
// beside it just asked for.
let intent: UrlIntent | null = null;

/**
 * Updates the page's query string (filters, search) with a soft navigation; see
 * nextIntent() for how quick changes add up.
 * `pending` is true while the server renders the new view.
 */
export function useUrlState() {
  const router = useRouter();
  const pathname = usePathname();
  const current = useSearchParams();
  const [pending, startTransition] = useTransition();

  function go(next: UrlIntent) {
    intent = next;
    const { query } = next;
    startTransition(() => {
      router.replace((query ? `${pathname}?${query}` : pathname) as Route, {
        scroll: false,
      });
    });
  }

  function update(patch: Record<string, string | undefined>) {
    go(nextIntent(intent, pathname, current.toString(), patch));
  }

  function clearFilters() {
    go(clearedIntent(intent, pathname, current.toString()));
  }

  return { update, clearFilters, pending, current };
}
