"use client";

import type { Route } from "next";
import { useListView, type FilterCategory } from "./category-filter";
import { PageNav } from "./page-nav";

interface PagerProps {
  /** id of the list, which gets the focus after a page change. */
  listId: string;
  basePath: string;
  param: string;
  categories: FilterCategory[];
  pages: Record<string, number>;
}

/** Page links for a list that CategoryFilter filters. Nothing for a single page. */
export function ListPager(props: PagerProps) {
  return <ListPagerNav {...props} {...useListView(props)} />;
}

export function ListPagerNav({
  listId,
  basePath,
  param,
  active,
  page,
  pageCount,
}: PagerProps & { active: string; page: number; pageCount: number }) {
  if (pageCount < 2) return null;
  return (
    <PageNav
      page={page}
      pageCount={pageCount}
      href={(n) => {
        const query = new URLSearchParams();
        if (active !== "all") query.set(param, active);
        if (n > 1) query.set("page", String(n));
        const text = query.toString();
        return (text ? `${basePath}?${text}` : basePath) as Route;
      }}
      scroll={false}
      onNavigate={() => {
        // The new items are at the top of the list, far above the link.
        const list = document.getElementById(listId);
        list?.focus({ preventScroll: true });
        list?.scrollIntoView();
      }}
      className="mt-6"
    />
  );
}
