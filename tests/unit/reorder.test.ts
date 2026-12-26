import { describe, expect, it } from "vitest";
import { orderedIdsSchema } from "@/lib/schemas/common";
import {
  inOrder,
  renumber,
  reorderOffReason,
  type Numbered,
} from "@/lib/reorder";

const list = (...ids: string[]): Numbered[] =>
  ids.map((id, sortOrder) => ({ id, sortOrder }));

/** The whole list after the changes are saved. */
function after(rows: Numbered[], ids: string[]) {
  const changes = renumber(rows, ids);
  if (!changes) return null;
  const saved = new Map(changes.map((row) => [row.id, row.sortOrder]));
  return rows
    .map((row) => ({ ...row, sortOrder: saved.get(row.id) ?? row.sortOrder }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

describe("renumber", () => {
  it("puts a list of one page in the new order", () => {
    expect(after(list("a", "b", "c"), ["c", "a", "b"])).toEqual(
      list("c", "a", "b"),
    );
  });

  it("moves a middle page only within the places it holds", () => {
    const rows = list("a", "b", "c", "d", "e", "f");
    expect(after(rows, ["d", "c"])).toEqual(list("a", "b", "d", "c", "e", "f"));
    // Rows that are no longer side by side still leave the others alone.
    expect(after(rows, ["f", "c", "a"])).toEqual(
      list("f", "b", "c", "d", "e", "a"),
    );
  });

  it("settles equal numbers and gaps in the order they are shown", () => {
    const rows = [
      { id: "a", sortOrder: 0 },
      { id: "b", sortOrder: 0 },
      { id: "c", sortOrder: 0 },
      { id: "d", sortOrder: 40 },
    ];
    expect(after(rows, ["b", "a"])).toEqual(list("b", "a", "c", "d"));
  });

  it("returns only the rows whose number changes", () => {
    expect(renumber(list("a", "b", "c"), ["b", "a"])).toEqual([
      { id: "b", sortOrder: 0 },
      { id: "a", sortOrder: 1 },
    ]);
    expect(renumber(list("a", "b"), ["a", "b"])).toEqual([]);
  });

  it("refuses an id that was deleted meanwhile", () => {
    expect(renumber(list("a", "b"), ["b", "gone", "a"])).toBeNull();
  });
});

describe("the rows on screen", () => {
  it("follow a list of ids, and new rows stay at the end", () => {
    const rows = list("a", "b", "c");
    expect(inOrder(rows, ["b", "gone", "a"]).map((row) => row.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
  });

  it("can be dragged only when the list is whole and in its own order", () => {
    const own = { searchTerm: "", sortBy: "sortOrder", sortOrder: "asc" };
    const reason = (change: Partial<typeof own>) =>
      reorderOffReason({ ...own, ...change } as Parameters<
        typeof reorderOffReason
      >[0]);
    expect(reason({})).toBeUndefined();
    expect(reason({ searchTerm: "x" })).toMatch(/search/);
    expect(reason({ sortBy: "name" })).toMatch(/Sort by Order/);
    expect(reason({ sortOrder: "desc" })).toMatch(/Sort by Order/);
  });

  it("are sent as unique ids", () => {
    expect(orderedIdsSchema.safeParse(["a", "b"]).success).toBe(true);
    expect(orderedIdsSchema.safeParse(["a", "a"]).success).toBe(false);
    expect(orderedIdsSchema.safeParse([]).success).toBe(false);
  });
});
