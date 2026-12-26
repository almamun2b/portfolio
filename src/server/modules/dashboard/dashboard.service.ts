import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { can } from "@/lib/auth/permissions";
import type { DashboardStatsDTO } from "@/lib/dto";
import { CACHE_TAGS } from "@/server/core/cache";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import * as messages from "../messages/messages.repository";
import * as postRepo from "../posts/posts.repository";
import * as projectRepo from "../projects/projects.repository";
import * as sessions from "../sessions/sessions.repository";
import * as users from "../users/users.repository";

export async function getDashboardStats(): Promise<DashboardStatsDTO> {
  const { role } = await requireAccess("dashboard");
  return getDashboardStatsCached(can(role, "users"));
}

async function getDashboardStatsCached(
  withUsers: boolean,
): Promise<DashboardStatsDTO> {
  "use cache";
  cacheTag(CACHE_TAGS.DASHBOARD);
  cacheLife("admin");
  const [
    totalUsers,
    activeUsers,
    disabledUsers,
    activeSessions,
    projects,
    publishedProjects,
    posts,
    publishedPosts,
    newMessages,
  ] = await Promise.all([
    users.count(),
    users.count("ACTIVE"),
    users.count("DISABLED"),
    sessions.countActive(),
    projectRepo.count(),
    projectRepo.count("PUBLISHED"),
    postRepo.count(),
    postRepo.count("PUBLISHED"),
    messages.count("NEW"),
  ]);
  return {
    users: withUsers
      ? {
          total: totalUsers,
          active: activeUsers,
          disabled: disabledUsers,
          sessions: activeSessions,
        }
      : null,
    projects,
    publishedProjects,
    posts,
    publishedPosts,
    newMessages,
  };
}
