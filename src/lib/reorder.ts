/** A copy of `items` with the one at `from` moved to position `to`. */
export function moveItem<T>(
  items: readonly T[],
  from: number,
  to: number,
): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item === undefined || to < 0 || to > next.length) return [...items];
  next.splice(to, 0, item);
  return next;
}

/** `items` in the order of `ids`; the ones `ids` doesn't name stay at the end. */
export function inOrder<T extends { id: string }>(
  items: readonly T[],
  ids: readonly string[],
): T[] {
  const place = (item: T) => {
    const index = ids.indexOf(item.id);
    return index < 0 ? ids.length : index;
  };
  return [...items].sort((a, b) => place(a) - place(b));
}

export interface Numbered {
  id: string;
  sortOrder: number;
}

/**
 * Numbers a whole list 0, 1, 2… after some of its rows (the page on screen)
 * were put in the order of `ids`. Those rows swap only the places they already
 * hold, so rows on other pages stay where they are. `rows` is the full list in
 * its present order. Returns the rows whose number changes, or null when an id
 * is no longer in the list.
 */
export function renumber(
  rows: readonly Numbered[],
  ids: readonly string[],
): Numbered[] | null {
  const known = new Set(rows.map((row) => row.id));
  if (ids.some((id) => !known.has(id))) return null;
  const moved = new Set(ids);
  const queue = [...ids];
  return rows
    .map((row, sortOrder) => ({
      id: moved.has(row.id) ? (queue.shift() ?? row.id) : row.id,
      sortOrder,
    }))
    .filter(
      ({ id, sortOrder }) =>
        rows.find((row) => row.id === id)?.sortOrder !== sortOrder,
    );
}

/** Why the rows of a list can't be dragged now; undefined when they can. */
export function reorderOffReason({
  searchTerm,
  sortBy,
  sortOrder,
}: {
  searchTerm: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
}): string | undefined {
  if (searchTerm) return "Clear the search to change the order.";
  if (sortBy !== "sortOrder" || sortOrder !== "asc")
    return "Sort by Order, lowest first, to change the order.";
  return undefined;
}
