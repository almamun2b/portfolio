import {
  BriefcaseBusiness,
  Component,
  FolderKanban,
  FolderTree,
  Images,
  Inbox,
  MessagesSquare,
  LayoutDashboard,
  Newspaper,
  ScrollText,
  Settings,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";
import { can, type Permission } from "@/lib/auth/permissions";

// The single registry of admin modules. It drives the sidebar, the dashboard's
// module cards, and the breadcrumbs. A new module is one entry here plus its
// route folder under src/app/admin/(dashboard)/ (ARCHITECTURE.md › Modules).

/** Leaves a link out for a role that can't open it. */
export const navVisibility = ({ permission }: NavItem): string | undefined =>
  can("EDITOR", permission) ? undefined : "editor:hidden";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** Where the menu goes when the module opens on a page below `href`. */
  start?: string;
  /** What it takes to open it. */
  permission: Permission;
  /** "soon" modules render a Coming soon page and a badge. */
  status: "ready" | "soon";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/admin",
        permission: "dashboard",
        label: "Dashboard",
        description: "Activity and system overview.",
        icon: LayoutDashboard,
        status: "ready",
      },
    ],
  },
  {
    label: "Portfolio",
    items: [
      {
        href: "/admin/projects",
        permission: "projects",
        label: "Projects",
        description: "Case studies and portfolio work.",
        icon: FolderKanban,
        status: "ready",
      },
      {
        href: "/admin/project-categories",
        permission: "projectCategories",
        label: "Project categories",
        description: "Categories shown on /projects and case studies.",
        icon: FolderTree,
        status: "ready",
      },
      {
        href: "/admin/professions",
        permission: "professions",
        label: "Professions",
        description: "Roles, experience, and services.",
        icon: BriefcaseBusiness,
        status: "soon",
      },
    ],
  },
  {
    label: "Blog",
    items: [
      {
        href: "/admin/blogs",
        permission: "posts",
        label: "Posts",
        description: "Articles and notes.",
        icon: Newspaper,
        status: "ready",
      },
      {
        href: "/admin/blog-categories",
        permission: "blogCategories",
        label: "Blog categories",
        description: "Categories shown on /blog and posts.",
        icon: Tags,
        status: "ready",
      },
    ],
  },
  {
    label: "Library",
    items: [
      {
        href: "/admin/media",
        permission: "media",
        label: "Media",
        description: "Images, videos, audio and documents.",
        icon: Images,
        status: "ready",
      },
    ],
  },
  {
    label: "Audience",
    items: [
      {
        href: "/admin/messages",
        permission: "messages",
        label: "Inbox",
        description: "What visitors sent through the contact form.",
        icon: Inbox,
        status: "ready",
      },
      {
        href: "/admin/assistant",
        permission: "assistant",
        label: "Assistant",
        description: "What visitors asked the assistant, and its answers.",
        icon: MessagesSquare,
        status: "ready",
      },
    ],
  },
  {
    label: "System",
    items: [
      {
        href: "/admin/users",
        permission: "users",
        label: "Users",
        description: "Add, edit, disable, and remove accounts.",
        icon: Users,
        status: "ready",
      },
      {
        href: "/admin/audit-log",
        permission: "audit",
        label: "Audit log",
        description: "Who signed in and what changed.",
        icon: ScrollText,
        status: "ready",
      },
      {
        href: "/admin/settings",
        permission: "settings",
        label: "Settings",
        description: "Site-wide configuration.",
        icon: Settings,
        status: "ready",
      },
      {
        href: "/admin/ui-kit",
        permission: "uiKit",
        start: "/admin/ui-kit/buttons",
        label: "UI kit",
        description: "Every component, with its variants and states.",
        icon: Component,
        status: "ready",
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export const ADMIN_COOKIE = "admin-sidebar";

/** Active when the path matches; "/admin" only matches exactly. */
export function isActive(href: string, pathname: string): boolean {
  return href === "/admin"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}
