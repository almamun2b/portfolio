"use client";

import { useState } from "react";
import {
  AvatarUpload,
  FileDropzone,
  UploadButton,
  UploadList,
} from "@/components/ui/file-upload";
import { NativeFile } from "@/components/ui/native";
import { toast } from "@/components/ui/toast-store";
import {
  useUploadQueue,
  type UploadFn,
} from "@/components/ui/use-upload-queue";
import { Example, KitGrid, KitGroup } from "./kit";

/** Pretends to send a file: about two seconds, stoppable, nothing leaves the browser. */
function pretend(fail: boolean): UploadFn {
  return (_file, { signal, onProgress }) =>
    new Promise((resolve, reject) => {
      let percent = 0;
      const timer = setInterval(() => {
        percent += 5;
        onProgress(percent);
        if (fail && percent >= 60) {
          clearInterval(timer);
          reject(new Error("The connection dropped. Try again."));
        } else if (percent >= 100) {
          clearInterval(timer);
          resolve();
        }
      }, 100);
      signal.addEventListener("abort", () => {
        clearInterval(timer);
        reject(new Error("Cancelled"));
      });
    });
}

const works = pretend(false);
const fails = pretend(true);

function QueueDemo({ upload, hint }: { upload: UploadFn; hint: string }) {
  const queue = useUploadQueue(upload);
  return (
    <>
      <FileDropzone
        multiple
        hint={hint}
        onFiles={queue.add}
        {...queue.zone}
        onCancel={queue.cancel}
      />
      <UploadList
        items={queue.items}
        onRemove={queue.remove}
        onRetry={queue.retry}
      />
    </>
  );
}

function ImageDemo() {
  const queue = useUploadQueue(works);
  return (
    <>
      <FileDropzone
        compact
        accept="image/png,image/jpeg,image/webp"
        maxSize={5_000_000}
        label="Drop one picture, or choose it"
        hint="PNG, JPG or WebP, up to 5 MB"
        onFiles={queue.add}
        {...queue.zone}
        onCancel={queue.cancel}
      />
      <UploadList
        items={queue.items}
        onRemove={queue.remove}
        onRetry={queue.retry}
      />
    </>
  );
}

/** True for two seconds after `start`, as if something were being saved. */
function usePretendSave() {
  const [saving, setSaving] = useState(false);
  return {
    saving,
    start: () => {
      setSaving(true);
      setTimeout(() => {
        setSaving(false);
      }, 2000);
    },
  };
}

function NativeFileDemo() {
  const { saving, start } = usePretendSave();
  return (
    <>
      <NativeFile aria-label="One file" loading={saving} onChange={start} />
      <NativeFile aria-label="Several files, small" multiple size="sm" />
      <NativeFile aria-label="Disabled" disabled />
    </>
  );
}

function AvatarDemo() {
  const { saving, start } = usePretendSave();
  return (
    <AvatarUpload
      name="Ada Byron"
      email="ada@example.com"
      loading={saving}
      onFile={(file) => {
        if (!file) return;
        start();
        toast.info(`${file.name} would be saved here.`);
      }}
    />
  );
}

export function UploadsSection() {
  const [names, setNames] = useState<string[]>([]);
  return (
    <KitGroup
      title="Uploads"
      description="These only pretend to upload. Nothing leaves your browser and nothing is saved."
    >
      <KitGrid>
        <Example
          title="File input"
          kind="native"
          note="While a file is on its way the field itself dims."
        >
          <NativeFileDemo />
        </Example>
        <Example title="Upload button" kind="custom">
          <div className="flex flex-wrap gap-3">
            <UploadButton
              multiple
              onFiles={(files) => {
                setNames(files.map((file) => file.name));
              }}
            >
              Choose files
            </UploadButton>
            <UploadButton
              variant="outline"
              accept=".pdf"
              onFiles={(files) => {
                setNames(files.map((file) => file.name));
              }}
            >
              Only PDF
            </UploadButton>
          </div>
          <p role="status" className="text-sm text-muted-foreground">
            {names.length ? `Chosen: ${names.join(", ")}` : "Nothing chosen."}
          </p>
        </Example>
        <Example
          title="Several files"
          kind="custom"
          note="The box itself shows the progress and keeps its size."
        >
          <QueueDemo upload={works} hint="Any type" />
        </Example>
        <Example
          title="When an upload fails"
          kind="custom"
          note="Every file here stops at 60%, so you can see retry."
        >
          <QueueDemo upload={fails} hint="Always fails" />
        </Example>
        <Example
          title="One picture, with rules"
          kind="custom"
          note="Try a PDF or a large photo: it says why it was refused."
        >
          <ImageDemo />
        </Example>
        <Example
          title="Profile picture"
          kind="custom"
          note="Choose a picture: it dims, with a spinner in its middle."
        >
          <AvatarDemo />
          <FileDropzone
            compact
            disabled
            label="Disabled"
            onFiles={() => null}
          />
        </Example>
      </KitGrid>
    </KitGroup>
  );
}
