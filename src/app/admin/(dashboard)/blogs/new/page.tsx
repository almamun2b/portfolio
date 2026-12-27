import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FreshOnVisit } from "@/components/admin/fresh-on-visit";
import { idSchema } from "@/lib/schemas/common";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listAllBlogCategories } from "@/server/modules/blog-categories/blog-categories.service";
import { getPostCopies } from "@/server/modules/posts/posts.service";
import { PostEditor } from "../_components/post-editor";

export const metadata: Metadata = { title: "New post" };

/**
 * An empty editor. Once a copy is saved the address carries its id (`?post=`),
 * so the same open page goes on with it, and a reload does too.
 */
export default async function NewPostPage({
  searchParams,
}: PageProps<"/admin/blogs/new">) {
  await requireAccess("posts");
  const id = idSchema.safeParse((await searchParams).post).data;
  const [copies, categories] = await Promise.all([
    id ? getPostCopies(id) : undefined,
    listAllBlogCategories(),
  ]);
  if (copies === null) notFound();
  return (
    <FreshOnVisit>
      <PostEditor
        copies={copies}
        categories={categories.map((c) => ({ value: c.id, label: c.name }))}
      />
    </FreshOnVisit>
  );
}
