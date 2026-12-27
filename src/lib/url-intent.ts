/** Where the list is going: the address shows it only once the server has answered. */
export interface UrlIntent {
  path: string;
  /** Every query the address may still show on the way there, the one it started from first. */
  via: string[];
  query: string;
}

/**
 * The next query of a list. `current` is the address, which stays behind while
 * a navigation runs: a filter chosen meanwhile has to build on where the list is
 * going, or it would undo the search that is on its way. Changing anything but
 * `page` drops `page`, so a new filter starts on page 1.
 */
export function nextIntent(
  last: UrlIntent | null,
  path: string,
  current: string,
  patch: Record<string, string | undefined>,
): UrlIntent {
  const going = last?.path === path && last.via.includes(current) ? last : null;
  const next = new URLSearchParams(going?.query ?? current);
  for (const [key, value] of Object.entries(patch)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  if (!("page" in patch)) next.delete("page");
  return {
    path,
    via: going ? [...going.via, going.query] : [current],
    query: next.toString(),
  };
}

/** What a list keeps when its filters are cleared: they say how it is shown, not what is in it. */
const VIEW = new Set(["page", "limit", "sortBy", "sortOrder"]);

/** A list's query without its search and filters, back on page 1, and whether it had any. */
export function withoutFilters(current: string): {
  query: string;
  filtered: boolean;
} {
  const all = [...new URLSearchParams(current)];
  const kept = all.filter(([key]) => VIEW.has(key));
  return {
    query: new URLSearchParams(
      kept.filter(([key]) => key !== "page"),
    ).toString(),
    filtered: kept.length < all.length,
  };
}

/** Clears the filters of a list, the ones still on their way included. */
export function clearedIntent(
  last: UrlIntent | null,
  path: string,
  current: string,
): UrlIntent {
  const going = nextIntent(last, path, current, {});
  return { ...going, query: withoutFilters(going.query).query };
}
