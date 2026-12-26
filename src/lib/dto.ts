// Plain, serializable shapes the DAL returns. Dates are ISO strings so they
// survive unstable_cache (JSON) and the Server -> Client Component boundary.
// Never add passwordHash, token hashes, or other secrets here.
import type { Role } from "./auth/permissions";
import type { MediaDriver } from "./media/storage-config";
import type { PostLanguage } from "./post-language";

export interface UserDTO {
  id: string;
  name: string | null;
  email: string;
  /** Address of the profile picture. */
  imageUrl: string | null;
  role: Role;
  status: "ACTIVE" | "DISABLED";
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionDTO {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}

export interface AuditLogDTO {
  id: string;
  action: string;
  actor: { id: string; name: string | null; email: string } | null;
  targetType: string | null;
  targetId: string | null;
  ip: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface DashboardStatsDTO {
  /** Null for someone who may not see the users. */
  users: {
    total: number;
    active: number;
    disabled: number;
    sessions: number;
  } | null;
  projects: number;
  publishedProjects: number;
  posts: number;
  publishedPosts: number;
  newMessages: number;
}

export type PublishStatusDTO = "DRAFT" | "PUBLISHED";

export interface ProjectCategoryRefDTO {
  id: string;
  slug: string;
  name: string;
}

export interface ProjectCategoryDTO extends ProjectCategoryRefDTO {
  description: string | null;
  sortOrder: number;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BlogCategoryRefDTO {
  id: string;
  slug: string;
  name: string;
}

export interface BlogCategoryDTO extends BlogCategoryRefDTO {
  description: string | null;
  sortOrder: number;
  postCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectShotDTO {
  src: string;
  width: number;
  height: number;
  alt: string;
  device: "desktop" | "mobile" | "detail";
}

/** A project as the admin sees it (drafts included, ids, timestamps). */
export interface ProjectAdminDTO {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  context: string;
  contribution: string;
  role: string;
  year: string;
  featured: boolean;
  status: PublishStatusDTO;
  sortOrder: number;
  stack: string[];
  problem: string;
  approach: string[];
  outcomes: string[];
  myPart: string[];
  links: { live?: string; source?: string; api?: string; apiSource?: string };
  coverArt: string;
  media: ProjectShotDTO[];
  categories: ProjectCategoryRefDTO[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PostDTO {
  id: string;
  slug: string;
  language: PostLanguage;
  title: string;
  excerpt: string;
  body: string;
  readingMinutes: number;
  coverUrl: string | null;
  coverAlt: string | null;
  status: PublishStatusDTO;
  /** Shown in the large card at the top of /blog. The same on both copies. */
  featured: boolean;
  publishedAt: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  categories: BlogCategoryRefDTO[];
  createdAt: string;
  updatedAt: string;
}

export type PostSummaryDTO = Omit<PostDTO, "body">;

/** The copies of one post, by language. A language it isn't written in is missing. */
export type PostCopiesDTO = Partial<Record<PostLanguage, PostDTO>>;

/** One post in the admin list: a row, whatever the number of languages. */
export interface PostGroupDTO {
  slug: string;
  featured: boolean;
  /** The copy that names the row and opens first in the editor. */
  main: PostSummaryDTO;
  copies: Partial<Record<PostLanguage, PostSummaryDTO>>;
}

export interface MessageDTO {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  body: string;
  status: "NEW" | "READ" | "ARCHIVED";
  createdAt: string;
}

export interface MediaDTO {
  id: string;
  kind: "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT";
  /** PRIVATE files open only for signed-in admins and can't be placed on the site. */
  visibility: "PUBLIC" | "PRIVATE";
  /** What the library calls it. */
  name: string;
  /** The last part of its address: "designer.png". */
  fileName: string;
  alt: string | null;
  url: string;
  /** Next's image optimizer may resize it: it is public and on this site. */
  optimizable: boolean;
  /** The store it is in. */
  driver: MediaDriver;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  /** Seconds. */
  duration: number | null;
  createdAt: string;
  updatedAt: string;
}

/** What shows a media file: a post, a project, an account's picture, or the CV link of the profile. */
export interface MediaUsageDTO {
  type: "post" | "project" | "user" | "profile";
  id: string;
  title: string;
  status?: PublishStatusDTO;
}

/** What a change to a file gives back. */
export interface UpdatedMediaDTO extends MediaDTO {
  /** It got another address, in every post and project that shows it. */
  moved: boolean;
}

/** What came of deleting several files. */
export interface DeletedMediaDTO {
  deleted: number;
  /** Files that are still there, for example because a post shows them. */
  kept: { id: string; name: string; reason: string }[];
}

export interface MediaDetailDTO extends MediaDTO {
  uploadedBy: string | null;
  usage: MediaUsageDTO[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPage: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}
