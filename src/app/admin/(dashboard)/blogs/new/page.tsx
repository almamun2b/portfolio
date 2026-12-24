import type { Metadata } from "next";
import { FreshOnVisit } from "@/components/admin/fresh-on-visit";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { listAllBlogCategories } from "@/server/modules/blog-categories/blog-categories.service";
import { PostEditor } from "../_components/post-editor";

export const metadata: Metadata = { title: "New post" };

export default async function NewPostPage() {
  await requireAdmin();
  const categories = await listAllBlogCategories();
  return (
    <FreshOnVisit>
      <PostEditor
        categories={categories.map((c) => ({ value: c.id, label: c.name }))}
      />
    </FreshOnVisit>
  );
}
