"use client";

import { ArrowRight } from "lucide-react";
import { useRef, useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FileThumb, UploadButton } from "@/components/ui/file-upload";
import type { ActionResult } from "@/lib/action-result";
import type { MediaDTO, UpdatedMediaDTO } from "@/lib/dto";
import { acceptFor, KIND_LABELS, MEDIA_LIMITS } from "@/lib/media/rules";
import { replaceMediaAction } from "@/server/modules/media/media.actions";
import { MediaThumb } from "./media-thumb";
import { sendReplacement } from "./send-file";
import { useMediaUsage } from "./use-media-usage";

const PREVIEW = "aspect-[4/3] h-auto w-full rounded-2xl border-border-strong";

/** What happens, with the number of places once it is known. */
function consequence(noun: string, used: number | null) {
  if (used === 0)
    return `No post or project shows it. The old ${noun} is deleted, and this can't be undone.`;
  const where =
    used === null
      ? "everywhere it is used"
      : `in ${String(used)} ${used === 1 ? "place" : "places"}`;
  return `The new ${noun} takes its place ${where}, right away. The old one is deleted, and this can't be undone. Posts keep their own description, so check that it still fits.`;
}

/**
 * Puts another file in the place of this one: choose it, confirm, done. There
 * is nothing to save after it, and nothing is sent before the confirmation.
 */
export function ReplaceMedia({
  media,
  size,
  onReplaced,
}: {
  media: MediaDTO;
  size?: "sm";
  onReplaced?: ((media: MediaDTO) => void) | undefined;
}) {
  const noun = KIND_LABELS[media.kind].toLowerCase();
  const [file, setFile] = useState<File | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const used = useMediaUsage(media.id, file !== null);

  const send = async (): Promise<ActionResult<UpdatedMediaDTO>> => {
    if (!file) return { ok: false, error: "Choose a file first." };
    const sending = new AbortController();
    abort.current = sending;
    setPercent(0);
    try {
      const upload = await sendReplacement(file, {
        kinds: [media.kind],
        visibility: media.visibility,
        signal: sending.signal,
        onProgress: setPercent,
      });
      sending.signal.throwIfAborted();
      setPercent(100);
      return await replaceMediaAction(null, { id: media.id, upload });
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "The upload failed.",
      };
    } finally {
      setPercent(null);
    }
  };
  const replace = useConfirmAction({
    run: send,
    successMessage: `${KIND_LABELS[media.kind]} replaced.`,
    onDone: (saved) => {
      setFile(null);
      onReplaced?.(saved);
    },
  });

  let label = `Replace ${noun}`;
  if (percent !== null)
    label =
      percent < 100 ? `Uploading ${String(Math.round(percent))}%` : "Saving";

  return (
    <>
      <UploadButton
        variant="outline"
        {...(size ? { size } : {})}
        accept={acceptFor([media.kind])}
        maxSize={MEDIA_LIMITS[media.kind]}
        onFiles={([chosen]) => {
          replace.clearError();
          if (chosen) setFile(chosen);
        }}
      >
        Replace {noun}
      </UploadButton>
      <ConfirmDialog
        open={file !== null}
        onOpenChange={(open) => {
          if (open) return;
          // Closing stops an upload that is still on its way.
          abort.current?.abort();
          setFile(null);
        }}
        title={`Replace this ${noun}?`}
        description={
          <div className="flex flex-col gap-4">
            {file ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-xs">
                <MediaThumb
                  media={media}
                  sizes="12rem"
                  bare
                  className={PREVIEW}
                />
                <ArrowRight aria-label="becomes" className="size-5" />
                <FileThumb file={file} className={PREVIEW} />
              </div>
            ) : null}
            <p>{consequence(noun, used)}</p>
          </div>
        }
        confirmLabel={label}
        pending={replace.pending}
        error={replace.error}
        onConfirm={replace.confirm}
      />
    </>
  );
}
