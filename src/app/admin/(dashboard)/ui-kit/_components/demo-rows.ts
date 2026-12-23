import { z } from "zod";

export interface DemoRow {
  id: string;
  name: string;
  kind: "Website" | "App" | "Tool";
  status: "Live" | "Paused" | "Draft";
  hours: number;
}

const KINDS = ["Website", "App", "Tool"] as const;
const STATES = ["Live", "Paused", "Draft"] as const;

/** 34 made-up rows, the same on every visit. */
const ROWS: DemoRow[] = Array.from({ length: 34 }, (_, i) => ({
  id: String(i + 1),
  name: `Example item ${String(i + 1).padStart(2, "0")}`,
  kind: KINDS[i % 3] ?? "Website",
  status: STATES[(i * 7 + 2) % 3] ?? "Live",
  hours: ((i * 37) % 90) + 4,
}));

const listSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  limit: z.coerce.number().int().min(5).max(100).catch(10),
  searchTerm: z.string().catch(""),
  kind: z.enum(KINDS).optional().catch(undefined),
  sortBy: z.enum(["name", "kind", "status", "hours"]).catch("name"),
  sortOrder: z.enum(["asc", "desc"]).catch("asc"),
});

/** Filters, sorts and pages the rows the way a real list does in the database. */
export function listDemoRows(query: Record<string, string | undefined>) {
  const params = listSchema.parse(query);
  const { sortBy, limit, kind } = params;
  const term = params.searchTerm.trim().toLowerCase();
  const direction = params.sortOrder === "asc" ? 1 : -1;
  const found = ROWS.filter(
    (row) =>
      (!kind || row.kind === kind) && row.name.toLowerCase().includes(term),
  ).sort((a, b) => {
    const [x, y] = [a[sortBy], b[sortBy]];
    return direction * (x < y ? -1 : x > y ? 1 : 0);
  });
  const totalPage = Math.max(1, Math.ceil(found.length / limit));
  const page = Math.min(params.page, totalPage);
  return {
    params,
    rows: found.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: found.length, totalPage },
  };
}
