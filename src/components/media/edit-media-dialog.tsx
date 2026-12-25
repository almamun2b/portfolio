"use client";

import { Save } from "lucide-react";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { MediaDTO } from "@/lib/dto";
import { MediaForm } from "./media-form";
import { MediaThumb } from "./media-thumb";

/** The form for one file in a window of its own. */
export function EditMediaDialog({
  media,
  onSaved,
  onClose,
}: {
  media: MediaDTO;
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
        className="mb-4 aspect-video rounded-2xl border border-border-strong"
      />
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
