"use client";

import { Save } from "lucide-react";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { MediaDTO } from "@/lib/dto";
import { MediaForm } from "./media-form";
import { MediaThumb } from "./media-thumb";
import { ReplaceMedia } from "./replace-media";

/** The form for one file in a window of its own. */
export function EditMediaDialog({
  media,
  onSaved,
  onClose,
}: {
  media: MediaDTO;
  /** After a save, which closes the window, and after the file was replaced, which doesn't. */
  onSaved?: (media: MediaDTO) => void;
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
      <MediaThumb
        media={media}
        sizes="24rem"
        className="aspect-video rounded-2xl border border-border-strong"
      />
      <div className="mt-3 mb-4">
        <ReplaceMedia media={media} size="sm" onReplaced={onSaved} />
      </div>
      <MediaForm
        media={media}
        onSaved={(saved) => {
          onSaved?.(saved);
          onClose();
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton>
            <Save aria-hidden="true" /> Save
          </SubmitButton>
        </div>
      </MediaForm>
    </Dialog>
  );
}
