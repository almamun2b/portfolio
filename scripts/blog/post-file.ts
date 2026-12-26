import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import {
  POST_LANGUAGE,
  POST_LANGUAGES,
  type PostLanguage,
} from "../../src/lib/post-language";
import { postBodySchema } from "../../src/lib/schemas/posts";
import { renderPost } from "./render";

// Posts as files: content/blog/<slug>/post.<bn|en>.md, one per language, with
// every field of the admin's post form above the text (content/blog/README.md).

export const BLOG_DIR = path.resolve(import.meta.dirname, "../../content/blog");

const text = z.string().trim().min(1);
const metaSchema = z.strictObject({
  title: text,
  slug: text,
  language: z.enum(POST_LANGUAGES),
  summary: text,
  categories: z.array(text).min(1),
  /** Kept with the post for other places it may go; this site has no tags. */
  tags: z.array(text).min(1),
  cover: text,
  coverAlt: text,
  seoTitle: text,
  seoDescription: text,
  status: z.enum(["DRAFT", "PUBLISHED"]),
});
export type PostMeta = z.output<typeof metaSchema>;

export interface PostFile {
  slug: string;
  language: PostLanguage;
  meta: PostMeta | null;
  /** The text as the editor takes it, pictures included. */
  html: string;
  cover: { src: string; file: string } | null;
  /** What to fix before pasting; the live form would refuse most of these. */
  problems: string[];
}

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const fileName = (language: PostLanguage) =>
  `post.${POST_LANGUAGE[language].tag}.md`;

/** A picture from the post's images folder, inside the page itself: the editor uploads it when the post is saved. */
function pictureIn(folder: string) {
  return (name: string): string | null => {
    const type = TYPES[path.extname(name).toLowerCase()];
    const file = path.resolve(folder, name);
    if (
      !type ||
      path.dirname(file) !== path.join(folder, "images") ||
      !existsSync(file)
    )
      return null;
    return `data:${type};base64,${readFileSync(file).toString("base64")}`;
  };
}

const issues = (error: z.ZodError) =>
  error.issues.map((issue) =>
    [issue.path.join("."), issue.message].filter(Boolean).join(": "),
  );

/** What the live form would say about this post. */
function checkForm(meta: PostMeta, html: string): string[] {
  const { summary, title, slug, language, coverAlt, status } = meta;
  const result = postBodySchema.safeParse({
    title,
    slug,
    language,
    excerpt: summary,
    // Pictures are uploaded on paste, so their bytes never count as text.
    body: html.replace(/src="data:[^"]*"/g, ""),
    coverAlt,
    status,
    seoTitle: meta.seoTitle,
    seoDescription: meta.seoDescription,
  });
  if (result.success) return [];
  return issues(result.error).map((line) =>
    line.replace(/^excerpt/, "summary"),
  );
}

export function parsePost(
  source: string,
  slug: string,
  language: PostLanguage,
  picture: (name: string) => string | null,
): Omit<PostFile, "cover"> & { cover: string | null } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  const problems: string[] = [];
  let raw: unknown = {};
  try {
    raw = match ? parse(match[1] ?? "") : {};
  } catch (error) {
    problems.push(error instanceof Error ? error.message : "Bad front matter.");
  }
  const parsed = metaSchema.safeParse(raw);
  if (!parsed.success) problems.push(...issues(parsed.error));
  const meta = parsed.success ? parsed.data : null;
  const { html, missing } = renderPost(match?.[2] ?? source, {
    cover: meta?.cover ?? "",
    picture,
  });
  problems.push(...missing.map((name) => `Picture not found: ${name}`));
  const cover = meta ? picture(meta.cover) : null;
  if (meta) {
    if (!cover) problems.push(`Cover not found: ${meta.cover}`);
    if (meta.slug !== slug)
      problems.push(`slug: must be the folder's name, ${slug}`);
    if (meta.language !== language)
      problems.push(`language: must be ${language} in ${fileName(language)}`);
    problems.push(...checkForm(meta, html));
  }
  return { slug, language, meta, html, cover, problems };
}

export function readPost(
  slug: string,
  language: PostLanguage,
): PostFile | null {
  const folder = path.join(BLOG_DIR, slug);
  const file = path.join(folder, fileName(language));
  if (path.dirname(folder) !== BLOG_DIR || !existsSync(file)) return null;
  const { cover, ...post } = parsePost(
    readFileSync(file, "utf8"),
    slug,
    language,
    pictureIn(folder),
  );
  return {
    ...post,
    cover:
      cover && post.meta
        ? { src: cover, file: path.join(folder, post.meta.cover) }
        : null,
  };
}

/** Every folder with its copies; null marks a language that isn't written yet. */
export function readPosts() {
  return readdirSync(BLOG_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => ({
      slug: name,
      copies: POST_LANGUAGES.map((language) => ({
        language,
        post: readPost(name, language),
      })),
    }));
}
