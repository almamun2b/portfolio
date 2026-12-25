import type { ProjectCategoryDTO, Paginated } from "@/lib/dto";
import type {
  ProjectCategoryInput,
  ProjectCategoryListParams,
  UpdateProjectCategoryInput,
} from "@/lib/schemas/project-categories";
import { projectCategoryBodySchema } from "@/lib/schemas/project-categories";
import { renumber } from "@/lib/reorder";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import { QueryBuilder } from "query-builder-prisma";
import "server-only";
import { PROJECT_CATEGORY_SEARCHABLE_FIELDS } from "./project-categories.constants";
import {
  projectCategorySelect,
  isUniqueViolation,
  toProjectCategoryDTO,
  type ProjectCategoryRow,
} from "./project-categories.model";

const slugTaken = () =>
  AppError.conflict("That slug is already in use.", {
    slug: ["That slug is already in use."],
  });
const gone = () => AppError.notFound("That category no longer exists.");

/** The order of the public site; the id only settles equal names. */
const ORDER = [
  { sortOrder: "asc" as const },
  { name: "asc" as const },
  { id: "asc" as const },
];

// ---- reads -----------------------------------------------------------------

export async function listProjectCategories(
  params: ProjectCategoryListParams,
): Promise<Paginated<ProjectCategoryDTO>> {
  await requireAdmin();
  return listProjectCategoriesCached(params);
}

async function listProjectCategoriesCached(
  params: ProjectCategoryListParams,
): Promise<Paginated<ProjectCategoryDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECT_CATEGORIES);
  cacheLife("admin");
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
  return {
    data: data.map((row) => toProjectCategoryDTO(row as ProjectCategoryRow)),
    meta,
  };
}

/** Every project category, ordered, for pickers in the project form. */
export async function listAllProjectCategories(): Promise<
  ProjectCategoryDTO[]
> {
  await requireAdmin();
  return listAllProjectCategoriesCached();
}

async function listAllProjectCategoriesCached(): Promise<ProjectCategoryDTO[]> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECT_CATEGORIES);
  cacheLife("admin");
  const rows = await db.projectCategory.findMany({
    select: projectCategorySelect,
    orderBy: ORDER,
  });
  return rows.map(toProjectCategoryDTO);
}

export async function getProjectCategoryById(
  id: string,
): Promise<ProjectCategoryDTO | null> {
  await requireAdmin();
  return getProjectCategoryByIdCached(id);
}

async function getProjectCategoryByIdCached(
  id: string,
): Promise<ProjectCategoryDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECT_CATEGORIES, CACHE_TAGS.projectCategory(id));
  cacheLife("admin");
  const row = await db.projectCategory.findUnique({
    where: { id },
    select: projectCategorySelect,
  });
  return row ? toProjectCategoryDTO(row) : null;
}

// ---- writes ----------------------------------------------------------------

export async function createProjectCategory(
  input: ProjectCategoryInput,
): Promise<ProjectCategoryDTO> {
  const actor = await assertAdmin();
  const data = projectCategoryBodySchema.parse(input);
  try {
    const row = await db.$transaction(async (tx) => {
      const last = await tx.projectCategory.aggregate({
        _max: { sortOrder: true },
      });
      const created = await tx.projectCategory.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          // A new category goes last unless the form gives a number.
          sortOrder: data.sortOrder ?? (last._max.sortOrder ?? -1) + 1,
        },
        select: projectCategorySelect,
      });
      await writeAudit(
        {
          actorId: actor.id,
          action: "projectCategory.create",
          targetType: "projectCategory",
          targetId: created.id,
          metadata: { slug: data.slug },
        },
        tx,
      );
      return created;
    });
    return toProjectCategoryDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

export async function updateProjectCategory(
  input: UpdateProjectCategoryInput,
): Promise<ProjectCategoryDTO> {
  const actor = await assertAdmin();
  const { id, ...rest } = input;
  const data = projectCategoryBodySchema.parse(rest);
  const before = await db.projectCategory.findUnique({
    where: { id },
    select: { slug: true, name: true },
  });
  if (!before) throw gone();
  try {
    const row = await db.$transaction(async (tx) => {
      const updated = await tx.projectCategory.update({
        where: { id },
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          sortOrder: data.sortOrder,
        },
        select: projectCategorySelect,
      });
      await writeAudit(
        {
          actorId: actor.id,
          action: "projectCategory.update",
          targetType: "projectCategory",
          targetId: id,
          metadata: { from: before, to: { slug: data.slug, name: data.name } },
        },
        tx,
      );
      return updated;
    });
    return toProjectCategoryDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

export async function deleteProjectCategory(id: string): Promise<void> {
  const actor = await assertAdmin();
  const target = await db.projectCategory.findUnique({
    where: { id },
    select: { slug: true, _count: { select: { projects: true } } },
  });
  if (!target) throw gone();
  if (target._count.projects > 0) {
    throw AppError.conflict(
      `${String(target._count.projects)} project(s) use this category. Move them to another category first.`,
    );
  }
  await db.$transaction(async (tx) => {
    await writeAudit(
      {
        actorId: actor.id,
        action: "projectCategory.delete",
        targetType: "projectCategory",
        targetId: id,
        metadata: { slug: target.slug },
      },
      tx,
    );
    await tx.projectCategory.delete({ where: { id } });
  });
}

/** Puts the categories of one list page in the order of `ids`. */
export async function reorderProjectCategories(ids: string[]): Promise<void> {
  const actor = await assertAdmin();
  await db.$transaction(async (tx) => {
    const rows = await tx.projectCategory.findMany({
      select: { id: true, sortOrder: true },
      orderBy: ORDER,
    });
    const changes = renumber(rows, ids);
    if (!changes)
      throw AppError.conflict(
        "A category in this list no longer exists. Refresh the page and try again.",
      );
    for (const { id, sortOrder } of changes)
      await tx.projectCategory.update({
        where: { id },
        data: { sortOrder },
        select: { id: true },
      });
    await writeAudit(
      {
        actorId: actor.id,
        action: "projectCategory.reorder",
        targetType: "projectCategory",
        metadata: { ids },
      },
      tx,
    );
  });
}
