interface ListedPost {
  slug: string;
  categories: { slug: string }[];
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

export const POSTS_PER_PAGE = 9;

/** One post as the reader sees it: a card, in whichever languages it exists. */
export interface PostGroup<T> {
  slug: string;
  copies: T[];
  /** Of every copy, so a category never lists a post in one language only. */
  categories: string[];
}

/** Joins each post with its translation, in the order the posts came in. */
export function groupPosts<T extends ListedPost>(posts: T[]): PostGroup<T>[] {
  const groups = new Map<string, PostGroup<T>>();
  for (const post of posts) {
    const group = groups.get(post.slug) ?? {
      slug: post.slug,
      copies: [],
      categories: [],
    };
    group.copies.push(post);
    group.categories = [
      ...new Set([...group.categories, ...post.categories.map((c) => c.slug)]),
    ];
    groups.set(post.slug, group);
  }
  return [...groups.values()];
}

/** The post for the large card: the one marked as featured, else the newest. */
export const featuredGroup = <T extends { featured: boolean }>(
  groups: PostGroup<T>[],
): PostGroup<T> | undefined =>
  groups.find((group) => group.copies.some((copy) => copy.featured)) ??
  groups[0];

/**
 * Which page each post is on, in the full list and in each of its categories,
 * as tokens: "all-2 backend-1". The page is static HTML with every post in it,
 * so CSS and the filter pick the posts to show by these. The featured post has
 * its own card, so it is left out of the full list.
 */
export function paginatePosts(
  groups: PostGroup<unknown>[],
  featuredSlug?: string,
  perPage = POSTS_PER_PAGE,
): { tokens: Map<string, string>; pages: Record<string, number> } {
  const counts = new Map<string, number>();
  const tokens = new Map<string, string>();
  for (const { slug, categories } of groups) {
    const keys = slug === featuredSlug ? categories : ["all", ...categories];
    const own = keys.map((key) => {
      const position = counts.get(key) ?? 0;
      counts.set(key, position + 1);
      return `${key}-${String(Math.floor(position / perPage) + 1)}`;
    });
    tokens.set(slug, own.join(" "));
  }
  const pages = Object.fromEntries(
    [...counts].map(([key, count]) => [key, Math.ceil(count / perPage)]),
  );
  return { tokens, pages };
}

/**
 * Posts to read next: the same category first, then the newest. Each one in
 * the reader's language when it exists in it.
 */
export function relatedPosts<T extends ListedPost & { language: string }>(
  posts: T[],
  current: ListedPost & { language: string },
  count = 3,
): T[] {
  const categories = new Set(current.categories.map((c) => c.slug));
  const others = groupPosts(posts).filter(({ slug }) => slug !== current.slug);
  const isClose = (group: PostGroup<T>) =>
    group.categories.some((slug) => categories.has(slug));
  return [
    ...others.filter(isClose),
    ...others.filter((group) => !isClose(group)),
  ]
    .slice(0, count)
    .flatMap(
      ({ copies }) =>
        copies.find((copy) => copy.language === current.language) ??
        copies[0] ??
        [],
    );
}
