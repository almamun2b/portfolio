import type { MetadataRoute } from "next";
import { LEGAL_UPDATED } from "@/lib/legal";
import { absoluteUrl } from "@/lib/site";
import {
  postAlternates,
  postHref,
  type PostLanguage,
} from "@/lib/post-language";
import { projectHref } from "@/lib/routes";
import { getPosts } from "@/server/modules/content/posts.service";
import { getProfileUpdatedAt } from "@/server/modules/content/profile.service";
import { getProjectDates } from "@/server/modules/content/projects.service";

/** The latest of some ISO dates; left out when there is none, because a made-up date teaches search engines to ignore them all. */
const latest = (dates: (string | null)[]) => {
  const last = dates
    .filter((date) => date !== null)
    .sort()
    .at(-1);
  return last ? { lastModified: last } : {};
};

/** Every address of a translated post lists all of them (hreflang). */
function languagesOf(slug: string, languages: PostLanguage[]) {
  const alternates = postAlternates(slug, languages);
  if (!alternates) return {};
  const addresses = Object.fromEntries(
    Object.entries(alternates).map(([tag, path]) => [tag, absoluteUrl(path)]),
  );
  return { alternates: { languages: addresses } };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, posts, profile] = await Promise.all([
    getProjectDates(),
    getPosts(),
    getProfileUpdatedAt(),
  ]);
  const projectDates = projects.map((project) => project.updatedAt);
  const pages = [
    { path: "/", ...latest([profile, ...projectDates]) },
    { path: "/projects", ...latest(projectDates) },
    ...(posts.length > 0
      ? [{ path: "/blog", ...latest(posts.map((post) => post.updatedAt)) }]
      : []),
    { path: "/about", ...latest([profile]) },
    { path: "/contact", ...latest([profile]) },
    ...Object.entries(LEGAL_UPDATED).map(([path, lastModified]) => ({
      path: `/${path}`,
      lastModified,
    })),
  ];
  return [
    ...pages.map(({ path, ...rest }) => ({ url: absoluteUrl(path), ...rest })),
    ...projects.map(({ slug, updatedAt }) => ({
      url: absoluteUrl(projectHref(slug)),
      lastModified: updatedAt,
    })),
    ...posts.map((post) => ({
      url: absoluteUrl(postHref(post)),
      lastModified: post.updatedAt,
      ...languagesOf(
        post.slug,
        posts
          .filter(({ slug }) => slug === post.slug)
          .map(({ language }) => language)
          .sort((a, b) => b.localeCompare(a)),
      ),
    })),
  ];
}
