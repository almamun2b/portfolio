import "server-only";
import type { PublishStatus, Prisma } from "@/generated/prisma/client";
import type { ProjectListParams } from "@/lib/schemas/projects";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { QueryBuilder } from "query-builder-prisma";
import { PROJECT_SEARCHABLE_FIELDS } from "./projects.constants";
import { projectSelect, type ProjectRow } from "./projects.model";

/** As /projects shows them. */
const PUBLIC_ORDER = [
  { sortOrder: "asc" as const },
  { createdAt: "asc" as const },
];

export async function findPage(params: ProjectListParams) {
  const { data, meta } = await new QueryBuilder(db.project)
    .search({
      searchText: params.searchTerm,
      fields: [...PROJECT_SEARCHABLE_FIELDS],
    })
    .filter({ status: params.status })
    .where(
      params.categoryId
        ? { projectCategories: { some: { id: params.categoryId } } }
        : {},
    )
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(projectSelect)
    .executeWithMeta();
  return { rows: data as ProjectRow[], meta };
}

export const findById = (id: string) =>
  db.project.findUnique({
    where: { id },
    select: { ...projectSelect, publishedAt: true },
  });

export const findPublished = () =>
  db.project.findMany({
    where: { status: "PUBLISHED" },
    select: projectSelect,
    orderBy: PUBLIC_ORDER,
  });

export const findPublishedDates = () =>
  db.project.findMany({
    where: { status: "PUBLISHED" },
    select: { slug: true, publishedAt: true, createdAt: true, updatedAt: true },
    orderBy: PUBLIC_ORDER,
  });

export const count = (status?: PublishStatus) =>
  db.project.count({ where: { status } });

/** The highest number in use, or null while there is no project. */
export async function lastSortOrder(): Promise<number | null> {
  const last = await db.project.aggregate({ _max: { sortOrder: true } });
  return last._max.sortOrder;
}

export const create = (data: Prisma.ProjectCreateInput, tx: Tx) =>
  tx.project.create({ data, select: projectSelect });

export const update = (id: string, data: Prisma.ProjectUpdateInput, tx: Tx) =>
  tx.project.update({ where: { id }, data, select: projectSelect });

export const remove = (id: string, tx: Tx) =>
  tx.project.delete({ where: { id }, select: { id: true } });
