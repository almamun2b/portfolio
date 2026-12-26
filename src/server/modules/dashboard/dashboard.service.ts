import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { DashboardStatsDTO } from "@/lib/dto";
import { CACHE_TAGS } from "@/server/core/cache";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import * as messages from "../messages/messages.repository";
import * as postRepo from "../posts/posts.repository";
import * as projectRepo from "../projects/projects.repository";
import * as sessions from "../sessions/sessions.repository";
import * as users from "../users/users.repository";

export async function getDashboardStats(): Promise<DashboardStatsDTO> {
  await requireAdmin();
  return getDashboardStatsCached();
}

async function getDashboardStatsCached(): Promise<DashboardStatsDTO> {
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
    totalUsers,
    activeUsers,
    disabledUsers,
    activeSessions,
    projects,
    publishedProjects,
    posts,
    publishedPosts,
    newMessages,
  };
}
