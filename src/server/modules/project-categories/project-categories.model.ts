import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ProjectCategoryDTO, ProjectCategoryRefDTO } from "@/lib/dto";

export const projectCategoryRefSelect = {
  id: true,
  slug: true,
  name: true,
} satisfies Prisma.ProjectCategorySelect;

export const projectCategorySelect = {
  ...projectCategoryRefSelect,
  description: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { projects: true } },
} satisfies Prisma.ProjectCategorySelect;

export type ProjectCategoryRow = Prisma.ProjectCategoryGetPayload<{
  select: typeof projectCategorySelect;
}>;

export function toProjectCategoryDTO(
  row: ProjectCategoryRow,
): ProjectCategoryDTO {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    sortOrder: row.sortOrder,
    projectCount: row._count.projects,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toProjectCategoryRef(
  row: ProjectCategoryRefDTO,
): ProjectCategoryRefDTO {
  return { id: row.id, slug: row.slug, name: row.name };
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}
