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
