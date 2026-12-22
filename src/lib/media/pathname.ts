import { mediaRule, type MediaExtension, type MediaVisibility } from "./rules";

// Keys in the store: `<environment>/<year>/<month>/<name>-<random>.<ext>`,
// with `private/` after the environment for files only admins may open.
// The environment comes first so a preview deployment that shares the store
// can never touch a production file.

const PATHNAME =
  /^([a-z]+)\/(private\/)?\d{4}\/\d{2}\/[a-z0-9-]{1,90}\.([a-z0-9]{2,5})$/;

/** "My photo (1).JPG" -> "my-photo-1". */
function slugOf(name: string): string {
  const slug = name
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "file";
}

export function buildPathname({
  environment,
  visibility = "PUBLIC",
  name,
  extension,
  random,
  now,
}: {
  environment: string;
  visibility?: MediaVisibility;
  name: string;
  extension: MediaExtension;
  random: string;
  now: Date;
}): string {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const folder =
    visibility === "PRIVATE" ? `${environment}/private` : environment;
  return `${folder}/${year}/${month}/${slugOf(name)}-${random}.${extension}`;
}

/** The rule for a key of this environment, and who may open it; null for any other key, `..` included. */
export function ownPathnameRule(pathname: string, environment: string) {
  const match = PATHNAME.exec(pathname);
  const rule = match?.[1] === environment ? mediaRule(pathname) : null;
  if (!rule) return null;
  const visibility: MediaVisibility = match?.[2] ? "PRIVATE" : "PUBLIC";
  return { ...rule, visibility };
}
