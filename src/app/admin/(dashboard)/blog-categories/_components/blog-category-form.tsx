"use client";

import { Save } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { TextField, TextareaField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import type { BlogCategoryDTO } from "@/lib/dto";
import {
  createBlogCategoryAction,
  updateBlogCategoryAction,
} from "@/server/modules/blog-categories/blog-categories.actions";

const loadCreateSchema = () =>
  import("@/lib/schemas/blog-categories").then(
    (m) => m.createBlogCategorySchema,
  );
const loadUpdateSchema = () =>
  import("@/lib/schemas/blog-categories").then(
    (m) => m.updateBlogCategorySchema,
  );

/** Create (no `category`) or edit one blog category. */
export function BlogCategoryForm({
  category,
  onDone,
  onCancel,
}: {
  category?: BlogCategoryDTO;
  onDone: () => void;
  onCancel: () => void;
}) {
  return (
    <ActionForm
      action={category ? updateBlogCategoryAction : createBlogCategoryAction}
      schema={category ? loadUpdateSchema : loadCreateSchema}
      successMessage={
        category ? "Blog category updated." : "Blog category created."
      }
      onSuccess={onDone}
      className="flex flex-col gap-5"
      aria-label={category ? "Edit blog category" : "Add blog category"}
    >
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <TextField
        name="name"
        label="Name"
        defaultValue={category?.name ?? ""}
        autoComplete="off"
        required
      />
      <TextField
        name="slug"
        label="Slug"
        hint="Used in URLs, like /blog?category=nextjs. Lowercase letters, numbers, and dashes."
        defaultValue={category?.slug ?? ""}
        autoComplete="off"
        required
      />
      <TextareaField
        name="description"
        label="Description"
        hint="Optional. For your own reference."
        defaultValue={category?.description ?? ""}
        className="min-h-24"
      />
      <TextField
        name="sortOrder"
        label="Order"
        hint={
          category
            ? "Lower numbers come first on the site."
            : "Lower numbers come first on the site. Leave empty to add at the end."
        }
        type="number"
        inputMode="numeric"
        min={0}
        defaultValue={category?.sortOrder ?? ""}
      />
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Saving">
          <Save aria-hidden="true" />{" "}
          {category ? "Save changes" : "Add blog category"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
