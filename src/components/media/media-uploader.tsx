"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { FileDropzone, UploadList } from "@/components/ui/file-upload";
import { useUploadQueue } from "@/components/ui/use-upload-queue";
import type { MediaDTO } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import {
  acceptFor,
  KIND_LABELS,
  MEDIA_KINDS,
  MEDIA_LIMITS,
  type MediaKind,
} from "@/lib/media/rules";
import { sendFile } from "./send-file";

/** Drop zone and progress list that put files into the media library. */
export function MediaUploader({
  kinds = MEDIA_KINDS,
  onUploaded,
}: {
  kinds?: readonly MediaKind[];
  onUploaded?: (media: MediaDTO) => void;
}) {
  const [keepOriginal, setKeepOriginal] = useState(false);
  const queue = useUploadQueue(async (file, tools) => {
    const media = await sendFile(file, { kinds, keepOriginal, ...tools });
    onUploaded?.(media);
  });
  const limits = kinds
    .map(
      (kind) =>
        `${KIND_LABELS[kind].toLowerCase()} up to ${formatBytes(MEDIA_LIMITS[kind])}`,
    )
    .join(", ");
  return (
    <div className="flex flex-col gap-4">
      <FileDropzone
        multiple
        accept={acceptFor(kinds)}
        // The strictest check, per type, runs again before each file is sent.
        maxSize={Math.max(...kinds.map((kind) => MEDIA_LIMITS[kind]))}
        hint={limits.charAt(0).toUpperCase() + limits.slice(1)}
        onFiles={queue.add}
      />
      {kinds.includes("IMAGE") ? (
        <Checkbox
          checked={keepOriginal}
          onChange={(event) => {
            setKeepOriginal(event.target.checked);
          }}
          description={
            keepOriginal
              ? "The exact file is stored. A photo may still say where it was taken."
              : "JPG, PNG and WebP pictures are made smaller (2560px at most) and hidden data such as location is removed."
          }
        >
          Keep original pictures
        </Checkbox>
      ) : null}
      <UploadList
        items={queue.items}
        onRemove={queue.remove}
        onRetry={queue.retry}
      />
      {kinds.includes("DOCUMENT") ? (
        <Alert tone="info">
          Every file gets a public link, documents too. Don&apos;t upload
          anything private.
        </Alert>
      ) : null}
    </div>
  );
}
