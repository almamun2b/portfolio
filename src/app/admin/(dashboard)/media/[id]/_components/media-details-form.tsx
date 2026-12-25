"use client";

import { Save } from "lucide-react";
import { SubmitButton } from "@/components/forms/submit-button";
import { MediaForm } from "@/components/media/media-form";
import { Card } from "@/components/ui/card";
import type { MediaDTO } from "@/lib/dto";
import { DeleteMedia } from "./delete-media";

/** What can be changed about the file, with saving and deleting in one row under it. */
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
      <MediaForm media={media} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton size="sm" pendingLabel="Saving">
            <Save aria-hidden="true" /> Save details
          </SubmitButton>
          <DeleteMedia id={media.id} name={media.name} inUse={inUse} />
        </div>
      </MediaForm>
    </Card>
  );
}
