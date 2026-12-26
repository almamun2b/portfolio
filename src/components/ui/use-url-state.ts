"use client";

import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { nextIntent, type UrlIntent } from "@/lib/url-intent";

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

  function update(patch: Record<string, string | undefined>) {
    const { query } = (intent = nextIntent(
      intent,
      pathname,
      current.toString(),
      patch,
    ));
    startTransition(() => {
      router.replace((query ? `${pathname}?${query}` : pathname) as Route, {
        scroll: false,
      });
    });
  }

  return { update, pending, current };
}
