import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ProjectCategoryListParams } from "@/lib/schemas/project-categories";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { QueryBuilder } from "query-builder-prisma";
import { PROJECT_CATEGORY_SEARCHABLE_FIELDS } from "./project-categories.constants";
import {
  projectCategorySelect,
  type ProjectCategoryRow,
} from "./project-categories.model";

/** The order of the public site; the id only settles equal names. */
const ORDER = [
  { sortOrder: "asc" as const },
  { name: "asc" as const },
  { id: "asc" as const },
];

export async function findPage(params: ProjectCategoryListParams) {
  const { data, meta } = await new QueryBuilder(db.projectCategory)
    .search({
      searchText: params.searchTerm,
      fields: [...PROJECT_CATEGORY_SEARCHABLE_FIELDS],
    })
    .orderBy([
      { [params.sortBy]: params.sortOrder },
      { name: "asc" },
      { id: "asc" },
    ])
    .paginate({ page: params.page, limit: params.limit })
    .select(projectCategorySelect)
    .executeWithMeta();
  return { rows: data as ProjectCategoryRow[], meta };
}

export const findAll = () =>
  db.projectCategory.findMany({
    select: projectCategorySelect,
    orderBy: ORDER,
  });

export const findById = (id: string) =>
  db.projectCategory.findUnique({
    where: { id },
    select: projectCategorySelect,
  });

export const findOrder = (tx: Tx) =>
  tx.projectCategory.findMany({
    select: { id: true, sortOrder: true },
    orderBy: ORDER,
  });

/** How many of these ids exist. */
export const countByIds = (ids: string[]) =>
  db.projectCategory.count({ where: { id: { in: ids } } });

/** The highest number in use, or null while there is no category. */
export async function lastSortOrder(tx: Tx): Promise<number | null> {
  const last = await tx.projectCategory.aggregate({
    _max: { sortOrder: true },
  });
  return last._max.sortOrder;
}

export const create = (data: Prisma.ProjectCategoryCreateInput, tx: Tx) =>
  tx.projectCategory.create({ data, select: projectCategorySelect });

export const update = (
  id: string,
  data: Prisma.ProjectCategoryUpdateInput,
  tx: Tx,
) =>
  tx.projectCategory.update({
    where: { id },
    data,
    select: projectCategorySelect,
  });

export const remove = (id: string, tx: Tx) =>
  tx.projectCategory.delete({ where: { id }, select: { id: true } });

/** The categories of something published, in the owner's order, each with how much of it there is. */
export const findPublished = () =>
  db.projectCategory.findMany({
    where: { projects: { some: { status: "PUBLISHED" } } },
    select: {
      slug: true,
      name: true,
      description: true,
      _count: { select: { projects: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
