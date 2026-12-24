"use client";

import { Globe, Lock } from "lucide-react";
import { useRef, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { FileDropzone, UploadList } from "@/components/ui/file-upload";
import { RadioGroup } from "@/components/ui/radio-group";
import { useUploadQueue } from "@/components/ui/use-upload-queue";
import type { MediaDTO } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import {
  acceptFor,
  KIND_LABELS,
  MEDIA_KINDS,
  MEDIA_LIMITS,
  type MediaVisibility,
} from "@/lib/media/rules";
import { sendFile } from "./send-file";
import { UploadedFiles } from "./uploaded-files";

const LIMITS = MEDIA_KINDS.map(
  (kind) => `${KIND_LABELS[kind]} up to ${formatBytes(MEDIA_LIMITS[kind])}`,
).join(", ");

interface Choices {
  visibility: MediaVisibility;
  keepOriginal: boolean;
}

/** Drop zone that puts files into the media library, and shows what arrived. */
export function MediaUploader() {
  const [visibility, setVisibility] = useState<MediaVisibility>("PUBLIC");
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [uploaded, setUploaded] = useState<MediaDTO[]>([]);
  // Each file keeps the choices it was added with: a waiting private file must
  // not become public because the switch was moved for the next one.
  const choices = useRef(new WeakMap<File, Choices>());
  const queue = useUploadQueue(async (file, tools) => {
    const media = await sendFile(file, {
      ...choices.current.get(file),
      ...tools,
    });
    setUploaded((before) => [...before, media]);
  });
  return (
    <div className="flex flex-col gap-5">
      <RadioGroup
        label="Who can open the files?"
        variant="card"
        orientation="horizontal"
        value={visibility}
        onValueChange={(value) => {
          setVisibility(value === "PRIVATE" ? "PRIVATE" : "PUBLIC");
        }}
        options={[
          {
            value: "PUBLIC",
            label: "Public",
            icon: <Globe aria-hidden="true" />,
            description: "Anyone with the link. For posts and projects.",
          },
          {
            value: "PRIVATE",
            label: "Private",
            icon: <Lock aria-hidden="true" />,
            description: "Only a signed-in admin. Can't be shown on the site.",
          },
        ]}
      />
      <FileDropzone
        multiple
        accept={acceptFor(MEDIA_KINDS)}
        // The strictest check, per type, runs again before each file is sent.
        maxSize={Math.max(...Object.values(MEDIA_LIMITS))}
        label={
          visibility === "PRIVATE"
            ? "Drop private files here, or choose them"
            : "Drop files here, or choose them"
        }
        hint={LIMITS}
        {...queue.zone}
        onCancel={queue.cancel}
        onFiles={(files) => {
          for (const file of files)
            choices.current.set(file, { visibility, keepOriginal });
          queue.add(files);
        }}
      />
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
      <UploadedFiles
        files={uploaded}
        onChange={(media) => {
          setUploaded((before) =>
            before.map((file) => (file.id === media.id ? media : file)),
          );
        }}
      />
      <UploadList
        items={queue.items}
        onRemove={queue.remove}
        onRetry={queue.retry}
      />
    </div>
  );
}
