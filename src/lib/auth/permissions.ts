// Who may do what in the admin, in one place. Services, Server Actions and
// Route Handlers check it on the server; the menu reads it too, but only to
// leave out links that would lead to a 404.

export const ROLES = ["ADMIN", "EDITOR"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  EDITOR: "Editor",
};

/** Everyone who can sign in. `account` is your own profile, password and sessions. */
const EVERYONE = [
  "account",
  "blogCategories",
  "dashboard",
  "media",
  "messages",
  "posts",
  "professions",
  "projectCategories",
  "projects",
  "settings",
  "uiKit",
] as const;

/**
 * People, and what keeps the site safe and running. `assistant`: what visitors
 * asked in private, and what the models cost. `audit`: it names other
 * accounts and their addresses. `editorAccess`: which posts an editor may
 * change, or they could lift the limit themselves. `storage`: where files are
 * kept; a wrong choice stops every upload.
 */
const ADMIN_ONLY = [
  "assistant",
  "audit",
  "editorAccess",
  "storage",
  "users",
] as const;

export type Permission =
  (typeof EVERYONE)[number] | (typeof ADMIN_ONLY)[number];

const GRANTS: Record<Role, ReadonlySet<string>> = {
  ADMIN: new Set([...EVERYONE, ...ADMIN_ONLY]),
  EDITOR: new Set(EVERYONE),
};

/** The column could hold a role this version doesn't know; that one gets nothing. */
export const isRole = (value: string): value is Role =>
  (ROLES as readonly string[]).includes(value);

export const can = (role: Role, permission: Permission): boolean =>
  GRANTS[role].has(permission);

/**
 * The name of an action or route: what it needs, then what it does, as in
 * "posts.create". The part before the dot is what gets checked.
 */
export type GuardedName = `${Permission}.${string}`;

export const permissionOf = (name: GuardedName): Permission =>
  name.slice(0, name.indexOf(".")) as Permission;
