"use client";

import { useCallback, useId, useState, type ReactNode } from "react";
import { useMediaPicker } from "@/components/media/media-picker";
import { sendFileOnce } from "@/components/media/send-file";
import { Label } from "@/components/ui/field";
import { RichTextEditorLazy } from "@/components/ui/rich-text/lazy";
import type { PickMedia, UploadMedia } from "@/components/ui/rich-text/nodes";
import type { MediaDTO } from "@/lib/dto";
import { useFormState } from "./form-state";
import { renderPreview } from "./render-preview";

const toBlock = ({ id, url, alt }: Pick<MediaDTO, "id" | "url" | "alt">) => ({
  id,
  src: url,
  alt: alt ?? "",
});

/** Pasted and dropped files go into the media library too, unless it has them already. */
const uploadMedia: UploadMedia = async (file, kind, onProgress) => {
  try {
    const media = await sendFileOnce(file, {
      kinds: [kind],
      onProgress: (percent) => {
        onProgress(Math.round(percent));
      },
    });
    return { ok: true, media: toBlock(media) };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "The upload failed.",
    };
  }
};

/**
 * The blog editor: full Tiptap suite from `src/components/ui/rich-text/`.
 * The HTML goes into a hidden input named `name` on every change; the server
 * sanitizes it again on save, so this editor is a convenience, not a trust
 * boundary.
 */
export function RichTextField({
  name,
  label,
  hint,
  defaultValue = "",
  lang,
}: {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  defaultValue?: string;
  /** The language of the text, not of the label. */
  lang?: string;
  placeholder?: string;
}) {
  const id = useId();
  const error = useFormState().errors[name]?.[0];
  const [html, setHtml] = useState(defaultValue);
  const { pick, picker } = useMediaPicker();
  const pickMedia = useCallback<PickMedia>(
    async (kind) => {
      const media = await pick(kind);
      return media ? toBlock(media) : null;
    },
    [pick],
  );

  return (
    <div className="flex flex-col gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        {label}
      </Label>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <RichTextEditorLazy
        value={defaultValue}
        onHtmlChange={setHtml}
        pickMedia={pickMedia}
        uploadMedia={uploadMedia}
        renderPreview={renderPreview}
        label={typeof label === "string" ? label : "Post content"}
        lang={lang}
        invalid={Boolean(error)}
      />
      <input type="hidden" name={name} value={html} />
      {picker}
      {error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
