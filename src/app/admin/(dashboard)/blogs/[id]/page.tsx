import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FreshOnVisit } from "@/components/admin/fresh-on-visit";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listAllBlogCategories } from "@/server/modules/blog-categories/blog-categories.service";
import { getPostCopies } from "@/server/modules/posts/posts.service";
import { PostEditor } from "../_components/post-editor";

export const metadata: Metadata = { title: "Edit post" };

/** Edits the post in every language, whichever copy the id belongs to. */
export default async function EditPostPage({
  params,
}: PageProps<"/admin/blogs/[id]">) {
  await requireAccess("posts");
  const { id } = await params;
  const [copies, categories] = await Promise.all([
    getPostCopies(id),
    listAllBlogCategories(),
  ]);
  if (!copies) notFound();
  return (
    <FreshOnVisit>
      <PostEditor
        copies={copies}
        categories={categories.map((c) => ({ value: c.id, label: c.name }))}
      />
    </FreshOnVisit>
  );
}
