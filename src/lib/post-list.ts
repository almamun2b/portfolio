interface ListedPost {
  slug: string;
  categories: { slug: string }[];
}

/** Slugs that are in the list more than once: the same post in two languages. */
export function translatedSlugs(posts: { slug: string }[]): Set<string> {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const { slug } of posts) {
    if (seen.has(slug)) twice.add(slug);
    seen.add(slug);
  }
  return twice;
}

/** Posts per category slug, and in `all`. A post and its translation are one post. */
export function countPosts(posts: ListedPost[]): Record<string, number> {
  const slugs = new Map<string, Set<string>>([["all", new Set()]]);
  for (const post of posts) {
    for (const key of ["all", ...post.categories.map((c) => c.slug)]) {
      slugs.set(key, (slugs.get(key) ?? new Set()).add(post.slug));
    }
  }
  return Object.fromEntries(
    [...slugs].map(([key, found]) => [key, found.size]),
  );
}
