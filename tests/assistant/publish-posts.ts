import { readPosts } from "../../scripts/blog/post-file";
import { db } from "@/server/core/db";
import { sanitizePostHtml } from "@/server/core/rich-text";

/** Publishes the posts of content/blog into the test's own database. */
export async function publishPosts(): Promise<void> {
  const copies = readPosts().flatMap((file) =>
    file.copies.flatMap((copy) => copy.post ?? []),
  );
  await db.post.createMany({
    data: copies.flatMap(({ slug, language, meta, html }) => {
      if (!meta) return [];
      // The preview puts the pictures in the page; the site has addresses.
      const body = sanitizePostHtml(
        html.replace(/src="data:[^"]*"/g, 'src="/media/public/picture.png"'),
      );
      return {
        slug,
        language,
        title: meta.title,
        excerpt: meta.summary,
        body,
        bodyText: body.replace(/<[^>]+>/g, " "),
        status: "PUBLISHED" as const,
        publishedAt: new Date(),
      };
    }),
  });
}
