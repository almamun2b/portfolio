"use client";

import { Save } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import {
  SelectField,
  TextField,
  TextareaField,
} from "@/components/forms/form-fields";
import { MultiSelectField } from "@/components/forms/multi-select-field";
import { RichTextField } from "@/components/forms/rich-text-field";
import { SaveBar } from "@/components/forms/save-bar";
import { SubmitButton } from "@/components/forms/submit-button";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import type { PostDTO } from "@/lib/dto";
import { POST_LANGUAGE, type PostLanguage } from "@/lib/post-language";
import {
  createPostAction,
  updatePostAction,
} from "@/server/modules/posts/posts.actions";
import { CoverField } from "./cover-field";

const loadCreateSchema = () =>
  import("@/lib/schemas/posts").then((m) => m.createPostSchema);
const loadUpdateSchema = () =>
  import("@/lib/schemas/posts").then((m) => m.updatePostSchema);

/** Set by the editor, not typed into this form, or shared by both and saved with either. */
const NOT_TYPED = ["id", "language", "slug", "categoryIds"];

/**
 * One language of a post: its whole form, with its own save button. Without a
 * `postId` it creates that copy. The editor keeps the slug and the
 * categories, because both languages share them.
 */
export function PostForm({
  language,
  postId,
  post,
  slug,
  onSlugChange,
  categoryIds,
  onCategoriesChange,
  categories,
  onSaved,
  sharedChanged,
}: {
  language: PostLanguage;
  postId: string | undefined;
  /** The saved copy the form starts from. */
  post: PostDTO | undefined;
  slug: string;
  onSlugChange: (slug: string) => void;
  categoryIds: string[];
  onCategoriesChange: (ids: string[]) => void;
  categories: { value: string; label: string }[];
  onSaved: (post: { id: string; slug: string }) => void;
  /** The slug or the categories differ from what is saved. */
  sharedChanged: boolean;
}) {
  // What is typed is in the post's language, the labels around it in English.
  const { name, tag } = POST_LANGUAGE[language];
  return (
    <ActionForm
      action={postId ? updatePostAction : createPostAction}
      schema={postId ? loadUpdateSchema : loadCreateSchema}
      successMessage={`${name} post ${postId ? "saved" : "created"}.`}
      onSuccess={onSaved}
      guard={{ ignore: NOT_TYPED, also: sharedChanged }}
      className="flex flex-col gap-6"
      aria-label={`${name} post`}
    >
      {postId ? <input type="hidden" name="id" value={postId} /> : null}
      <input type="hidden" name="language" value={language} />
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <TextField
          name="title"
          lang={tag}
          label="Title"
          defaultValue={post?.title ?? ""}
          required
        />
        <TextField
          name="slug"
          label="Slug"
          hint="Lowercase letters, numbers, and dashes. Both languages share it, so a change here changes both."
          value={slug}
          onChange={(event) => {
            onSlugChange(event.target.value);
          }}
          autoComplete="off"
          required
        />
        <TextareaField
          name="excerpt"
          lang={tag}
          label="Summary"
          hint="Shown on the blog list and in search results (up to 320 characters)."
          defaultValue={post?.excerpt ?? ""}
          className="min-h-24"
          required
        />
        <RichTextField
          name="body"
          lang={tag}
          label="Post"
          hint="Type / on an empty line for every block. Pasted and dropped pictures are uploaded when you save."
          defaultValue={post?.body ?? ""}
        />
      </Card>
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Details</h2>
        {/* So that "none" is sent as well, and not taken for "unchanged". */}
        <input type="hidden" name="categoryIds" value="" />
        <MultiSelectField
          name="categoryIds"
          label="Blog categories"
          hint="Optional. Both languages share them, so a change here changes both."
          options={categories}
          placeholder="Search categories"
          values={categoryIds}
          onValuesChange={onCategoriesChange}
        />
        <CoverField url={post?.coverUrl ?? ""} alt={post?.coverAlt ?? ""} />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <TextField
            name="seoTitle"
            lang={tag}
            label="SEO title (optional)"
            hint="Up to 70 characters. Defaults to the title."
            defaultValue={post?.seoTitle ?? ""}
          />
          <TextField
            name="seoDescription"
            lang={tag}
            label="SEO description (optional)"
            hint="Up to 170 characters. Defaults to the summary."
            defaultValue={post?.seoDescription ?? ""}
          />
        </div>
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="w-full sm:max-w-56">
          <SelectField
            name="status"
            label="Status"
            hint="Drafts are visible only here."
            defaultValue={post?.status ?? "DRAFT"}
            options={[
              { value: "DRAFT", label: "Draft" },
              { value: "PUBLISHED", label: "Published" },
            ]}
          />
        </div>
      </Card>
      <SaveBar>
        {/* A phone has the arrow beside the title, and little room here. */}
        <div className="max-sm:hidden">
          <BackLink href="/admin/blogs" label="Back to posts" text />
        </div>
        <SubmitButton pendingLabel="Saving">
          <Save aria-hidden="true" /> {postId ? "Save" : "Create"} {name} post
        </SubmitButton>
      </SaveBar>
    </ActionForm>
  );
}
