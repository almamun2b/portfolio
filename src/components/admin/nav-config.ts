import {
  BriefcaseBusiness,
  Component,
  FolderKanban,
  FolderTree,
  Images,
  Inbox,
  LayoutDashboard,
  Newspaper,
  ScrollText,
  Settings,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

// The single registry of admin modules. It drives the sidebar, the dashboard's
// module cards, and the breadcrumbs. A new module is one entry here plus its
// route folder under src/app/admin/(dashboard)/ (ARCHITECTURE.md › Modules).

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** Where the menu goes when the module opens on a page below `href`. */
  start?: string;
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
        label: "Projects",
        description: "Case studies and portfolio work.",
        icon: FolderKanban,
        status: "ready",
      },
      {
        href: "/admin/project-categories",
        label: "Project categories",
        description: "Categories shown on /projects and case studies.",
        icon: FolderTree,
        status: "ready",
      },
      {
        href: "/admin/professions",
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
        label: "Posts",
        description: "Articles and notes.",
        icon: Newspaper,
        status: "ready",
      },
      {
        href: "/admin/blog-categories",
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
        label: "Inbox",
        description: "What visitors sent through the contact form.",
        icon: Inbox,
        status: "ready",
      },
    ],
  },
  {
    label: "System",
    items: [
      {
        href: "/admin/users",
        label: "Users",
        description: "Add, edit, disable, and remove admin accounts.",
        icon: Users,
        status: "ready",
      },
      {
        href: "/admin/audit-log",
        label: "Audit log",
        description: "Who signed in and what changed.",
        icon: ScrollText,
        status: "ready",
      },
      {
        href: "/admin/settings",
        label: "Settings",
        description: "Site-wide configuration.",
        icon: Settings,
        status: "ready",
      },
      {
        href: "/admin/ui-kit",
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
