"use client";

import { X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FileThumb, UploadButton } from "@/components/ui/file-upload";
import type { MediaDTO } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import { acceptFor, KIND_LABELS, MEDIA_LIMITS } from "@/lib/media/rules";
import { useMediaUsage } from "./use-media-usage";

const places = (count: number) =>
  `${String(count)} ${count === 1 ? "place" : "places"}`;

/** Chooses the file that takes the place of this one. Nothing is sent before the form is saved. */
export function ReplaceField({
  media,
  file,
  onChange,
  percent,
}: {
  media: MediaDTO;
  file: File | null;
  onChange: (file: File | null) => void;
  /** How much of it was sent; null when nothing is on its way. */
  percent: number | null;
}) {
  const noun = KIND_LABELS[media.kind].toLowerCase();
  const used = useMediaUsage(media.id, file !== null);
  return (
    <div className="flex flex-col gap-3">
      <UploadButton
        variant="outline"
        size="sm"
        accept={acceptFor([media.kind])}
        maxSize={MEDIA_LIMITS[media.kind]}
        onFiles={([chosen]) => {
          if (chosen) onChange(chosen);
        }}
      >
        {file ? `Choose another ${noun}` : `Replace ${noun}`}
      </UploadButton>
      {file ? (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-border-strong p-2">
            <FileThumb file={file} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground" role="status">
                {percent === null
                  ? `${formatBytes(file.size)}, replaces the ${noun} when you save`
                  : `Uploading ${String(Math.round(percent))}%`}
              </p>
            </div>
            <Button
              variant="ghost"
              size="xs"
              disabled={percent !== null}
              onClick={() => {
                onChange(null);
              }}
            >
              <X aria-hidden="true" /> Keep the old one
            </Button>
          </div>
          <Alert tone="warning" title="This can't be undone">
            {used === 0
              ? `The old ${noun} is deleted. No post or project shows it.`
              : `The old ${noun} is deleted, and the new one takes its place ${used === null ? "everywhere it is used" : `in ${places(used)}`}. Posts keep their own description, so check that it still fits.`}
          </Alert>
        </>
      ) : null}
    </div>
  );
}
