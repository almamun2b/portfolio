import "server-only";
import type { PublishStatus, Prisma } from "@/generated/prisma/client";
import type { PostLanguage } from "@/lib/post-language";
import type { PostListParams } from "@/lib/schemas/posts";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { QueryBuilder } from "query-builder-prisma";
import { POST_SEARCHABLE_FIELDS } from "./posts.constants";
import { postSelect, postSummarySelect, type PostRow } from "./posts.model";

const connect = (ids: string[]) => ids.map((id) => ({ id }));

/** Written by someone else, or by an account that is gone. */
const notBy = (authorId: string) => ({
  OR: [{ authorId: null }, { authorId: { not: authorId } }],
});

/** Leaves out the posts that have a copy by someone else. */
async function onlyBy(authorId: string | undefined) {
  if (!authorId) return {};
  const others = await db.post.findMany({
    where: notBy(authorId),
    select: { slug: true },
    distinct: ["slug"],
  });
  return { slug: { notIn: others.map(({ slug }) => slug) } };
}

// ---- admin -----------------------------------------------------------------

/** Whether someone else wrote a language of this post. False for a slug nobody uses. */
export async function hasOtherAuthor(
  slug: string,
  authorId: string,
  client: Tx = db,
): Promise<boolean> {
  return (await client.post.count({ where: { slug, ...notBy(authorId) } })) > 0;
}

/** `authorId`: only posts that are entirely by this person. */
export async function findPage(params: PostListParams, authorId?: string) {
  const { data, meta } = await new QueryBuilder(db.post)
    .search({
      searchText: params.searchTerm,
      fields: [...POST_SEARCHABLE_FIELDS],
    })
    .filter({ status: params.status, language: params.language })
    .where({
      ...(params.categoryId
        ? { blogCategories: { some: { id: params.categoryId } } }
        : {}),
      ...(await onlyBy(authorId)),
    })
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(postSelect)
    .executeWithMeta();
  return { rows: data as PostRow[], meta };
}

/** The slugs of one list page, and how many there are. A post is listed when either copy matches. */
export async function findSlugPage(
  {
    page,
    limit,
    searchTerm,
    status,
    categoryId,
    sortBy,
    sortOrder,
  }: PostListParams,
  authorId?: string,
): Promise<{ slugs: string[]; total: number }> {
  const where = {
    status,
    ...(await onlyBy(authorId)),
    ...(categoryId ? { blogCategories: { some: { id: categoryId } } } : {}),
    ...(searchTerm
      ? {
          OR: POST_SEARCHABLE_FIELDS.map((field) => ({
            [field]: { contains: searchTerm, mode: "insensitive" as const },
          })),
        }
      : {}),
  };
  const [groups, all] = await Promise.all([
    db.post.groupBy({
      by: ["slug"],
      where,
      orderBy: [{ _max: { [sortBy]: sortOrder } }, { slug: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.post.groupBy({ by: ["slug"], where }),
  ]);
  return { slugs: groups.map(({ slug }) => slug), total: all.length };
}

export const findSummaries = (slugs: string[]) =>
  db.post.findMany({
    where: { slug: { in: slugs } },
    select: postSummarySelect,
  });

export const findById = (id: string) =>
  db.post.findUnique({
    where: { id },
    select: { ...postSelect, publishedAt: true },
  });

/** Every language of a post, in full. */
export const findCopies = (slug: string) =>
  db.post.findMany({ where: { slug }, select: postSelect });

/** What a new language takes over from the post it belongs to. */
export const findTranslation = (slug: string, tx: Tx) =>
  tx.post.findFirst({
    where: { slug },
    select: { featured: true, blogCategories: { select: { id: true } } },
  });

/** What the audit log keeps of the copies that are about to go. */
export const findForDelete = (
  where: { id: string } | { slug: string },
  tx: Tx,
) =>
  tx.post.findMany({
    where,
    select: { id: true, slug: true, language: true, title: true },
  });

export const count = (status?: PublishStatus) =>
  db.post.count({ where: { status } });

export const countCopies = (slug: string, tx: Tx) =>
  tx.post.count({ where: { slug } });

/** Whether anyone could have opened a copy of this post. */
export async function wasPublished(slug: string, tx: Tx): Promise<boolean> {
  return (
    (await tx.post.count({ where: { slug, publishedAt: { not: null } } })) > 0
  );
}

export const create = (
  data: Omit<Prisma.PostUncheckedCreateInput, "blogCategories">,
  categoryIds: string[],
  tx: Tx,
) =>
  tx.post.create({
    data: { ...data, blogCategories: { connect: connect(categoryIds) } },
    select: postSelect,
  });

/** Without `categoryIds` the post keeps the ones it has. */
export const update = (
  id: string,
  data: Omit<Prisma.PostUncheckedUpdateInput, "blogCategories">,
  categoryIds: string[] | undefined,
  tx: Tx,
) =>
  tx.post.update({
    where: { id },
    data: {
      ...data,
      ...(categoryIds && { blogCategories: { set: connect(categoryIds) } }),
    },
    select: postSelect,
  });

/** Gives the other copies the new slug; `id` has it already. */
export const moveCopies = (from: string, to: string, id: string, tx: Tx) =>
  tx.post.updateMany({
    where: { slug: from, id: { not: id } },
    data: { slug: to },
  });

/** Gives the other languages of a post its categories, without counting as an edit of them. */
export async function shareCategories(
  {
    id,
    slug,
    categoryIds,
  }: { id: string; slug: string; categoryIds: string[] },
  tx: Tx,
): Promise<void> {
  const copies = await tx.post.findMany({
    where: { slug, id: { not: id } },
    select: { id: true, updatedAt: true },
  });
  for (const copy of copies)
    await tx.post.update({
      where: { id: copy.id },
      data: {
        updatedAt: copy.updatedAt,
        blogCategories: { set: connect(categoryIds) },
      },
      select: { id: true },
    });
}

export const remove = (ids: string[], tx: Tx) =>
  tx.post.deleteMany({ where: { id: { in: ids } } });

/** At most one post is featured. SQL, because Prisma would also move `updatedAt`, and the text didn't change. */
export const setFeatured = (slug: string, featured: boolean, tx: Tx) =>
  tx.$executeRaw`UPDATE "Post" SET "featured" = ("slug" = ${slug} AND ${featured}) WHERE "featured" OR "slug" = ${slug}`;

// ---- public site: published posts only -------------------------------------

/** Newest first, without the bodies, which can be large. */
export const findPublished = ({
  category,
  limit,
}: {
  category?: string;
  limit?: number;
}) =>
  db.post.findMany({
    where: {
      status: "PUBLISHED",
      ...(category ? { blogCategories: { some: { slug: category } } } : {}),
    },
    select: postSummarySelect,
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: limit,
  });

/** With the bodies, for the assistant's index. */
export const findPublishedInFull = () =>
  db.post.findMany({
    where: { status: "PUBLISHED" },
    select: {
      slug: true,
      language: true,
      title: true,
      excerpt: true,
      body: true,
    },
    orderBy: [{ publishedAt: "desc" }, { slug: "asc" }, { language: "asc" }],
  });

export const findPublishedCopy = (slug: string, language: PostLanguage) =>
  db.post.findFirst({
    where: { slug, language, status: "PUBLISHED" },
    select: postSelect,
  });

export async function findPublishedLanguages(
  slug: string,
): Promise<PostLanguage[]> {
  const rows = await db.post.findMany({
    where: { slug, status: "PUBLISHED" },
    select: { language: true },
    orderBy: { language: "asc" },
  });
  return rows.map((row) => row.language);
}

export async function findPublishedSlugs(
  language: PostLanguage,
): Promise<string[]> {
  const rows = await db.post.findMany({
    where: { status: "PUBLISHED", language },
    select: { slug: true },
    orderBy: [{ publishedAt: "desc" }],
  });
  return rows.map((row) => row.slug);
}
