import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { postAlternates, postHref } from "@/lib/post-language";
import { projectHref } from "@/lib/routes";
import { getSiteLastModified } from "@/server/modules/content/clock.service";
import { getPostSlugs } from "@/server/modules/content/posts.service";
import { getProjectSlugs } from "@/server/modules/content/projects.service";

// Pages count as changed when the sitemap was last rendered (daily). The legal pages carry their own "last updated" date.
const LEGAL_UPDATED = new Date("2026-10-21");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [slugs, english, bengali] = await Promise.all([
    getProjectSlugs(),
    getPostSlugs("EN"),
    getPostSlugs("BN"),
  ]);
  const posts = [
    ...english.map((slug) => ({ slug, language: "EN" as const })),
    ...bengali.map((slug) => ({ slug, language: "BN" as const })),
  ];
  /** Every address of a translated post lists all of them (hreflang). */
  const languagesOf = (slug: string) => {
    const alternates = postAlternates(
      slug,
      posts.filter((post) => post.slug === slug).map((post) => post.language),
    );
    if (!alternates) return {};
    const languages = Object.fromEntries(
      Object.entries(alternates).map(([tag, path]) => [tag, absoluteUrl(path)]),
    );
    return { alternates: { languages } };
  };
  const built = await getSiteLastModified();
  const pages = [
    { path: "/", priority: 1, lastModified: built },
    { path: "/projects", priority: 0.9, lastModified: built },
    ...(posts.length > 0
      ? [{ path: "/blog", priority: 0.7, lastModified: built }]
      : []),
    { path: "/about", priority: 0.8, lastModified: built },
    { path: "/contact", priority: 0.7, lastModified: built },
    {
      path: "/privacy-policy",
      priority: 0.3,
      lastModified: new Date("2026-12-24"),
    },
    {
      path: "/terms-and-conditions",
      priority: 0.3,
      lastModified: LEGAL_UPDATED,
    },
  ];
  return [
    ...pages.map(({ path, priority, lastModified }) => ({
      url: absoluteUrl(path),
      lastModified,
      changeFrequency: "monthly" as const,
      priority,
    })),
    ...slugs.map((slug) => ({
      url: absoluteUrl(projectHref(slug)),
      lastModified: built,
      changeFrequency: "yearly" as const,
      priority: 0.6,
    })),
    ...posts.map((post) => ({
      url: absoluteUrl(postHref(post)),
      lastModified: built,
      changeFrequency: "yearly" as const,
      priority: 0.5,
      ...languagesOf(post.slug),
    })),
  ];
}
