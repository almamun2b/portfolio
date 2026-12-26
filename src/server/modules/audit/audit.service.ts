import type { AuditLogDTO, Paginated } from "@/lib/dto";
import type { AuditListParams } from "@/lib/schemas/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import { toAuditDTO } from "./audit.model";
import * as repo from "./audit.repository";

export async function listAuditLogs(
  params: AuditListParams,
): Promise<Paginated<AuditLogDTO>> {
  await requireAdmin();
  return listAuditLogsCached(params);
}

async function listAuditLogsCached(
  params: AuditListParams,
): Promise<Paginated<AuditLogDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.AUDIT);
  cacheLife("admin");
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toAuditDTO), meta };
}

/** Newest entries about one record (a user's detail page). */
export async function listAuditForTarget(
  targetType: string,
  targetId: string,
  limit = 8,
): Promise<AuditLogDTO[]> {
  await requireAdmin();
  return listAuditForTargetCached(targetType, targetId, limit);
}

async function listAuditForTargetCached(
  targetType: string,
  targetId: string,
  limit: number,
): Promise<AuditLogDTO[]> {
  "use cache";
  cacheTag(CACHE_TAGS.AUDIT);
  cacheLife("admin");
  const rows = await repo.findForTarget(targetType, targetId, limit);
  return rows.map(toAuditDTO);
}
