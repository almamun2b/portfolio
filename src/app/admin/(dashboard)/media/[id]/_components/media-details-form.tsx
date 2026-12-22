"use client";

import { Save } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { TextareaField, TextField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MediaDTO } from "@/lib/dto";
import { updateMediaAction } from "@/server/modules/media/media.actions";

export function MediaDetailsForm({ media }: { media: MediaDTO }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Details</CardTitle>
      </CardHeader>
      <CardContent>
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
              hint="Read aloud to people who can't see it, and used by search engines. Suggested when you place the file; places that already use it keep their own text."
              defaultValue={media.alt ?? ""}
              className="min-h-20"
            />
          )}
          <div>
            <SubmitButton pendingLabel="Saving">
              <Save aria-hidden="true" /> Save details
            </SubmitButton>
          </div>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
