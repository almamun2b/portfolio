import "server-only";
import type { AuditListParams } from "@/lib/schemas/audit";
import { db } from "@/server/core/db";
import { QueryBuilder } from "query-builder-prisma";
import { auditSelect, type AuditRow } from "./audit.model";

// Read only: rows are written by core/audit.ts, inside the change they record.

/** Projects and posts each have categories of their own; older entries say only "category". */
const inArea = (area: string) =>
  (area === "category"
    ? ["category", "projectCategory", "blogCategory"]
    : [area]
  ).map((prefix) => ({ action: { startsWith: `${prefix}.` } }));

export async function findPage(params: AuditListParams) {
  const term = params.searchTerm;
  const { data, meta } = await new QueryBuilder(db.auditLog)
    // The actor's email lives on a relation, which search() can't reach.
    .where({
      AND: [
        params.area ? { OR: inArea(params.area) } : {},
        term
          ? {
              OR: [
                { action: { contains: term, mode: "insensitive" } },
                { actor: { email: { contains: term, mode: "insensitive" } } },
              ],
            }
          : {},
      ],
    })
    .orderBy([{ createdAt: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(auditSelect)
    .executeWithMeta();
  return { rows: data as AuditRow[], meta };
}

/** The newest entries about one record. */
export const findForTarget = (
  targetType: string,
  targetId: string,
  limit: number,
) =>
  db.auditLog.findMany({
    where: { targetType, targetId },
    select: auditSelect,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
