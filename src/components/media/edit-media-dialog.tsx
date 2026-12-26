"use client";

import { Save } from "lucide-react";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { MediaDTO } from "@/lib/dto";
import { MediaForm } from "./media-form";
import { MediaThumb } from "./media-thumb";
import { ReplaceMedia } from "./replace-media";

/** One file in a window of its own: the picture at the left, the form beside it; stacked on a phone. */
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
      // One column on a phone, as wide as before.
      className="w-[min(100%-2rem,26rem)] md:w-[min(100%-2rem,48rem)]"
      title="Edit file"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-6">
        <div className="flex flex-col gap-3">
          <MediaThumb
            media={media}
            sizes="24rem"
            className="aspect-video rounded-2xl border border-border-strong md:aspect-[4/3]"
          />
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
      </div>
    </Dialog>
  );
}
