import {
  FolderKanban,
  Inbox,
  Newspaper,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { getDashboardStats } from "@/server/modules/dashboard/dashboard.service";

/** Streams in on its own: the numbers come from a tagged, cached read. */
export async function StatsSection() {
  const stats = await getDashboardStats();
  return (
    <section
      aria-label="Key numbers"
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
    >
      {stats.users ? (
        <>
          <StatCard
            label="Total users"
            value={stats.users.total}
            icon={Users}
          />
          <StatCard
            label="Active users"
            value={stats.users.active}
            icon={UserCheck}
          />
          <StatCard
            label="Disabled users"
            value={stats.users.disabled}
            icon={UserX}
          />
          <StatCard
            label="Active sessions"
            value={stats.users.sessions}
            icon={ShieldCheck}
            hint="Signed in right now"
          />
        </>
      ) : null}
      <StatCard
        label="Projects"
        value={stats.projects}
        icon={FolderKanban}
        hint={`${String(stats.publishedProjects)} published`}
      />
      <StatCard
        label="Blog posts"
        value={stats.posts}
        icon={Newspaper}
        hint={`${String(stats.publishedPosts)} published`}
      />
      <StatCard
        label="New messages"
        value={stats.newMessages}
        icon={Inbox}
        hint="Waiting in the inbox"
      />
    </section>
  );
}
