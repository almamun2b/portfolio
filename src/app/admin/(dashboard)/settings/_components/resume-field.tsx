"use client";

import { ExternalLink, FileText, X } from "lucide-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useFormState } from "@/components/forms/form-state";
import { sendFile, sendReplacement } from "@/components/media/send-file";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { UploadButton } from "@/components/ui/file-upload";
import { formatBytes } from "@/lib/files";
import { MEDIA_LIMITS } from "@/lib/media/rules";
import { RESUME_HREF } from "@/lib/resume";
import { replaceMediaAction } from "@/server/modules/media/media.actions";

/** The first resume is a new file of the library; each later one takes its place there. */
async function upload(
  file: File,
  fileId: string | null,
  onProgress: (percent: number) => void,
) {
  const options = { kinds: ["DOCUMENT"] as const, onProgress };
  if (fileId === null) return sendFile(file, options);
  const result = await replaceMediaAction(null, {
    id: fileId,
    upload: await sendReplacement(file, options),
  });
  if (result.ok) return result.data;
  throw new Error(result.error);
}

/** The CV at /resume.pdf, which the site's download buttons give. A new one is uploaded when the profile is saved. */
export function ResumeField({
  href: savedHref,
  fileId: savedId,
}: {
  href: string;
  /** Its file in the library; null while the site still has the one it came with. */
  fileId: string | null;
}) {
  const { errors, pending, beforeSend } = useFormState();
  const [saved, setSaved] = useState({ href: savedHref, id: savedId });
  const [file, setFile] = useState<File | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const error = errors.resumeHref?.[0];

  useEffect(
    () =>
      beforeSend(async () => {
        if (!file) return null;
        setPercent(0);
        try {
          const { id, url } = await upload(file, saved.id, setPercent);
          // The hidden input is read right after this.
          flushSync(() => {
            setSaved({ id, href: url });
            setFile(null);
          });
          return null;
        } catch (reason) {
          const why =
            reason instanceof Error ? reason.message : "The upload failed.";
          return `The resume could not be uploaded, so nothing was saved: ${why}`;
        } finally {
          setPercent(null);
        }
      }),
    [beforeSend, file, saved.id],
  );

  let state = "On the site now";
  if (percent !== null) state = `Uploading ${String(Math.round(percent))}%`;
  else if (file) state = `${formatBytes(file.size)}. Uploaded when you save.`;

  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Resume (PDF)</legend>
      <input type="hidden" name="resumeHref" value={saved.href} />
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border-strong bg-muted/40 p-3">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-muted text-muted-foreground"
        >
          <FileText className="size-5" />
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <p className="truncate text-sm font-medium">
            {file?.name ?? "resume.pdf"}
          </p>
          <p role="status" className="text-xs text-muted-foreground">
            {state}
          </p>
        </div>
        {file ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setFile(null);
            }}
          >
            <X aria-hidden="true" /> Keep the old one
          </Button>
        ) : (
          <ButtonLink size="sm" variant="ghost" external href={RESUME_HREF}>
            <ExternalLink aria-hidden="true" /> View resume
          </ButtonLink>
        )}
      </div>
      <div>
        <UploadButton
          variant="outline"
          accept=".pdf"
          maxSize={MEDIA_LIMITS.DOCUMENT}
          disabled={pending}
          onFiles={([chosen]) => {
            setFile(chosen ?? null);
          }}
        >
          Update resume
        </UploadButton>
      </div>
      <p className="text-xs text-muted-foreground">
        A PDF, up to {formatBytes(MEDIA_LIMITS.DOCUMENT)}. It takes the place of
        the old one, and the link stays the same: /resume.pdf.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
