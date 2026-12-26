import type { Paginated, ProjectAdminDTO } from "@/lib/dto";
import {
  DEFAULT_SHOT_SIZE,
  projectBodySchema,
  type ProjectBody,
  type ProjectInput,
  type ProjectListParams,
  type UpdateProjectInput,
} from "@/lib/schemas/projects";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import { claimSlug, forgetSlug, moveSlug } from "../content/slug-redirects";
import { withCurrentAddresses } from "../media/media.addresses";
import { isUniqueViolation } from "../project-categories/project-categories.model";
import * as categories from "../project-categories/project-categories.repository";
import { toProjectAdminDTO } from "./projects.model";
import * as repo from "./projects.repository";

const slugTaken = () =>
  AppError.conflict("That slug is already in use.", {
    slug: ["That slug is already in use."],
  });
const gone = () => AppError.notFound("That project no longer exists.");

// ---- reads -----------------------------------------------------------------

export async function listProjects(
  params: ProjectListParams,
): Promise<Paginated<ProjectAdminDTO>> {
  await requireAccess("projects");
  return listProjectsCached(params);
}

async function listProjectsCached(
  params: ProjectListParams,
): Promise<Paginated<ProjectAdminDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECTS);
  cacheLife("admin");
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toProjectAdminDTO), meta };
}

export async function getProjectById(
  id: string,
): Promise<ProjectAdminDTO | null> {
  await requireAccess("projects");
  return getProjectByIdCached(id);
}

async function getProjectByIdCached(
  id: string,
): Promise<ProjectAdminDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECTS, CACHE_TAGS.project(id));
  cacheLife("admin");
  const row = await repo.findById(id);
  return row ? toProjectAdminDTO(row) : null;
}

// ---- writes ----------------------------------------------------------------

async function toData(data: ProjectBody) {
  const links: Record<string, string> = {};
  if (data.liveUrl) links.live = data.liveUrl;
  if (data.sourceUrl) links.source = data.sourceUrl;
  if (data.apiUrl) links.api = data.apiUrl;
  if (data.apiSourceUrl) links.apiSource = data.apiSourceUrl;
  return {
    title: data.title,
    slug: data.slug,
    tagline: data.tagline,
    summary: data.summary,
    context: data.context,
    contribution: data.contribution,
    role: data.role,
    year: data.year,
    featured: data.featured,
    status: data.status,
    stack: data.stack,
    problem: data.problem,
    approach: data.approach,
    outcomes: data.outcomes,
    myPart: data.myPart,
    links,
    coverArt: data.coverArt,
    media: await Promise.all(
      data.media.map(async (shot) => ({
        src: await withCurrentAddresses(shot.src),
        alt: shot.alt,
        device: shot.device,
        width: shot.width ?? DEFAULT_SHOT_SIZE[shot.device].width,
        height: shot.height ?? DEFAULT_SHOT_SIZE[shot.device].height,
      })),
    ),
  };
}

async function assertCategories(ids: string[]): Promise<void> {
  const found = await categories.countByIds(ids);
  if (found !== ids.length) {
    throw AppError.validation("Unknown project category.", {
      categoryIds: ["One of the selected project categories no longer exists."],
    });
  }
}

async function nextSortOrder(): Promise<number> {
  return ((await repo.lastSortOrder()) ?? -1) + 1;
}

/** Publishing stamps `publishedAt` once; going back to draft keeps it. */
function publishedAtFor(
  status: "DRAFT" | "PUBLISHED",
  existing: Date | null,
): Date | null {
  return status === "PUBLISHED" ? (existing ?? new Date()) : existing;
}

export async function createProject(
  input: ProjectInput,
): Promise<ProjectAdminDTO> {
  const actor = await assertAccess("projects");
  const parsed = projectBodySchema.parse(input);
  await assertCategories(parsed.categoryIds);
  const data = await toData(parsed);
  const sortOrder = parsed.sortOrder ?? (await nextSortOrder());
  try {
    const row = await transaction(async (tx) => {
      await claimSlug(tx, "PROJECT", data.slug);
      const created = await repo.create(
        {
          ...data,
          sortOrder,
          publishedAt: publishedAtFor(data.status, null),
          projectCategories: {
            connect: parsed.categoryIds.map((id) => ({ id })),
          },
        },
        tx,
      );
      await writeAudit(
        {
          actorId: actor.id,
          action: "project.create",
          targetType: "project",
          targetId: created.id,
          metadata: { slug: data.slug, status: data.status },
        },
        tx,
      );
      return created;
    });
    return toProjectAdminDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

export async function updateProject(
  input: UpdateProjectInput,
): Promise<ProjectAdminDTO> {
  const actor = await assertAccess("projects");
  const { id, ...rest } = input;
  const parsed = projectBodySchema.parse(rest);
  const before = await repo.findById(id);
  if (!before) throw gone();
  await assertCategories(parsed.categoryIds);
  const data = await toData(parsed);
  try {
    const row = await transaction(async (tx) => {
      await moveSlug(tx, "PROJECT", {
        from: before.slug,
        to: data.slug,
        wasPublic: before.publishedAt !== null,
      });
      const updated = await repo.update(
        id,
        {
          ...data,
          sortOrder: parsed.sortOrder ?? before.sortOrder,
          publishedAt: publishedAtFor(data.status, before.publishedAt),
          projectCategories: {
            set: parsed.categoryIds.map((cid) => ({ id: cid })),
          },
        },
        tx,
      );
      await writeAudit(
        {
          actorId: actor.id,
          action: "project.update",
          targetType: "project",
          targetId: id,
          metadata: {
            from: { slug: before.slug, status: before.status },
            to: { slug: data.slug, status: data.status },
          },
        },
        tx,
      );
      return updated;
    });
    return toProjectAdminDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

export async function deleteProject(id: string): Promise<void> {
  const actor = await assertAccess("projects");
  const target = await repo.findById(id);
  if (!target) throw gone();
  await transaction(async (tx) => {
    await writeAudit(
      {
        actorId: actor.id,
        action: "project.delete",
        targetType: "project",
        targetId: id,
        metadata: { slug: target.slug, title: target.title },
      },
      tx,
    );
    await repo.remove(id, tx);
    await forgetSlug(tx, "PROJECT", target.slug);
  });
}
