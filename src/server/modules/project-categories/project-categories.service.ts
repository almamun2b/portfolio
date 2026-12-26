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
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import {
  isUniqueViolation,
  toProjectCategoryDTO,
} from "./project-categories.model";
import * as repo from "./project-categories.repository";

const slugTaken = () =>
  AppError.conflict("That slug is already in use.", {
    slug: ["That slug is already in use."],
  });
const gone = () => AppError.notFound("That category no longer exists.");

// ---- reads -----------------------------------------------------------------

export async function listProjectCategories(
  params: ProjectCategoryListParams,
): Promise<Paginated<ProjectCategoryDTO>> {
  await requireAccess("projectCategories");
  return listProjectCategoriesCached(params);
}

async function listProjectCategoriesCached(
  params: ProjectCategoryListParams,
): Promise<Paginated<ProjectCategoryDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECT_CATEGORIES);
  cacheLife("admin");
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toProjectCategoryDTO), meta };
}

/** Every project category, ordered, for pickers in the project form. */
export async function listAllProjectCategories(): Promise<
  ProjectCategoryDTO[]
> {
  await requireAccess("projectCategories");
  return listAllProjectCategoriesCached();
}

async function listAllProjectCategoriesCached(): Promise<ProjectCategoryDTO[]> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECT_CATEGORIES);
  cacheLife("admin");
  const rows = await repo.findAll();
  return rows.map(toProjectCategoryDTO);
}

export async function getProjectCategoryById(
  id: string,
): Promise<ProjectCategoryDTO | null> {
  await requireAccess("projectCategories");
  return getProjectCategoryByIdCached(id);
}

async function getProjectCategoryByIdCached(
  id: string,
): Promise<ProjectCategoryDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECT_CATEGORIES, CACHE_TAGS.projectCategory(id));
  cacheLife("admin");
  const row = await repo.findById(id);
  return row ? toProjectCategoryDTO(row) : null;
}

// ---- writes ----------------------------------------------------------------

export async function createProjectCategory(
  input: ProjectCategoryInput,
): Promise<ProjectCategoryDTO> {
  const actor = await assertAccess("projectCategories");
  const data = projectCategoryBodySchema.parse(input);
  try {
    const row = await transaction(async (tx) => {
      const last = await repo.lastSortOrder(tx);
      const created = await repo.create(
        {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          // A new category goes last unless the form gives a number.
          sortOrder: data.sortOrder ?? (last ?? -1) + 1,
        },
        tx,
      );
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
  const actor = await assertAccess("projectCategories");
  const { id, ...rest } = input;
  const data = projectCategoryBodySchema.parse(rest);
  const before = await repo.findById(id);
  if (!before) throw gone();
  try {
    const row = await transaction(async (tx) => {
      const updated = await repo.update(
        id,
        {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          sortOrder: data.sortOrder,
        },
        tx,
      );
      await writeAudit(
        {
          actorId: actor.id,
          action: "projectCategory.update",
          targetType: "projectCategory",
          targetId: id,
          metadata: {
            from: { slug: before.slug, name: before.name },
            to: { slug: data.slug, name: data.name },
          },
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
  const actor = await assertAccess("projectCategories");
  const target = await repo.findById(id);
  if (!target) throw gone();
  if (target._count.projects > 0) {
    throw AppError.conflict(
      `${String(target._count.projects)} project(s) use this category. Move them to another category first.`,
    );
  }
  await transaction(async (tx) => {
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
    await repo.remove(id, tx);
  });
}

/** Puts the categories of one list page in the order of `ids`. */
export async function reorderProjectCategories(ids: string[]): Promise<void> {
  const actor = await assertAccess("projectCategories");
  await transaction(async (tx) => {
    const rows = await repo.findOrder(tx);
    const changes = renumber(rows, ids);
    if (!changes)
      throw AppError.conflict(
        "A category in this list no longer exists. Refresh the page and try again.",
      );
    for (const { id, sortOrder } of changes)
      await repo.update(id, { sortOrder }, tx);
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
