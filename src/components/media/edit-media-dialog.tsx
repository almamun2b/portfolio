"use client";

import { Save } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { TextareaField, TextField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { MediaDTO } from "@/lib/dto";
import { updateMediaAction } from "@/server/modules/media/media.actions";
import { ALT_HINT } from "./chosen";
import { MediaThumb } from "./media-thumb";

/** A window over the upload window for one file's name and description. */
export function EditMediaDialog({
  media,
  onSaved,
  onClose,
}: {
  media: MediaDTO;
  onSaved: (media: MediaDTO) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      size="sm"
      title="Edit file"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ActionForm
        action={updateMediaAction}
        successMessage="File details saved."
        onSuccess={(saved) => {
          onSaved(saved);
          onClose();
        }}
        aria-label="File details"
        className="flex flex-col gap-4"
      >
        <MediaThumb
          media={media}
          sizes="24rem"
          className="aspect-video rounded-2xl border border-border-strong"
        />
        <input type="hidden" name="id" value={media.id} />
        <TextField
          name="name"
          label="File name"
          defaultValue={media.name}
          autoComplete="off"
          data-autofocus=""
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
            hint={media.kind === "IMAGE" ? ALT_HINT : undefined}
            defaultValue={media.alt ?? ""}
            maxLength={300}
            rows={3}
            className="min-h-0"
          />
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton>
            <Save aria-hidden="true" /> Save
          </SubmitButton>
        </div>
      </ActionForm>
    </Dialog>
  );
}
