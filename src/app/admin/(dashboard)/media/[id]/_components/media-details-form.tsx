"use client";

import { Save } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { TextareaField, TextField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card } from "@/components/ui/card";
import type { MediaDTO } from "@/lib/dto";
import { updateMediaAction } from "@/server/modules/media/media.actions";
import { DeleteMedia } from "./delete-media";

/** Name and description, with saving and deleting in one row under them. */
export function MediaDetailsForm({
  media,
  inUse,
}: {
  media: MediaDTO;
  /** In how many places the file is shown. */
  inUse: number;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <ActionForm
        action={updateMediaAction}
        successMessage="File details saved."
        aria-label="File details"
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="id" value={media.id} />
        <TextField
          name="name"
          label="Name"
          defaultValue={media.name}
          autoComplete="off"
          required
        />
        {media.kind === "DOCUMENT" ? null : (
          <TextareaField
            name="alt"
            label={
              media.kind === "IMAGE"
                ? "Description (alt text)"
                : "Description (optional)"
            }
            hint="Read aloud to people who can't see it. Places that already use the file keep their own text."
            defaultValue={media.alt ?? ""}
            rows={2}
            className="min-h-0"
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton size="sm" pendingLabel="Saving">
            <Save aria-hidden="true" /> Save details
          </SubmitButton>
          <DeleteMedia id={media.id} name={media.name} inUse={inUse} />
        </div>
      </ActionForm>
    </Card>
  );
}
