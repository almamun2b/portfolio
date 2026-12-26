"use client";

import type { Editor } from "@tiptap/core";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import { Field, fieldIds, Input } from "@/components/ui/field";

import { ALT_LABEL } from "@/lib/alt-text";

import type { UrlMediaKind } from "./media-commands";
import { insertUrlMedia } from "./insert-url-media";

const COPY = {
  image: {
    title: "Image from URL",
    description:
      "Add a picture that is already on the web. It is shown where your cursor is.",
    urlLabel: "Image address",
    urlPlaceholder: "https://example.com/photo.jpg",
    urlHint: "Starts with https://",
    textLabel: ALT_LABEL,
    textHint: "What the picture shows, for search engines and screen readers.",
  },
  video: {
    title: "Video from URL",
    description:
      "Add a YouTube or Vimeo video, or a video file, where your cursor is.",
    urlLabel: "Video address",
    urlPlaceholder: "https://www.youtube.com/watch?v=…",
    urlHint: "YouTube, Vimeo, or a .mp4 / .webm / .ogv link.",
    textLabel: "Title",
    textHint: "For screen readers. Left empty: “Video”.",
  },
  audio: {
    title: "Audio from URL",
    description: "Add a sound or podcast file where your cursor is.",
    urlLabel: "Audio address",
    urlPlaceholder: "https://example.com/episode.mp3",
    urlHint: "A direct https link to a .mp3, .m4a, .wav, .ogg or .flac file.",
    textLabel: "Title",
    textHint: "For screen readers. Left empty: “Audio”.",
  },
} as const;

/** Editor-sized controls: the dialog should feel like part of the toolbar, not a page. */
const COMPACT_INPUT = "h-9 rounded-xl px-3 text-sm";

function UrlMediaForm({
  editor,
  kind,
  onClose,
}: {
  editor: Editor;
  kind: UrlMediaKind;
  onClose: () => void;
}) {
  const copy = COPY[kind];
  const id = useId();
  const urlRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState({ url: "", text: "", caption: "" });
  const [error, setError] = useState<string | undefined>();
  // The dialog is shown just after this mounts and would give the focus to its close button, so ask a moment later.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      urlRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  const ready =
    values.url.trim() !== "" && (kind !== "image" || values.text.trim() !== "");
  const set =
    (name: keyof typeof values) => (event: { target: { value: string } }) => {
      setValues((previous) => ({ ...previous, [name]: event.target.value }));
      if (name === "url") setError(undefined);
    };

  const submit = () => {
    if (!ready) return;
    const problem = insertUrlMedia(editor, kind, values);
    if (problem) {
      setError(problem);
      urlRef.current?.focus();
    } else onClose();
  };
  // These fields sit inside the post's own <form>: Enter must insert the block, never save the post.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement))
      return;
    event.preventDefault();
    submit();
  };

  return (
    // Not a <form> (one is already around the editor), and no `name`s, so none of this is posted with the article.
    <div className="flex flex-col gap-3 p-4" onKeyDown={onKeyDown}>
      <div className="flex items-center justify-between gap-2">
        {/* The dialog's own heading is read out; this one is only for the eyes. */}
        <p aria-hidden="true" className="text-sm font-semibold">
          {copy.title}
        </p>
        <DialogCloseButton onClose={onClose} className="size-8" />
      </div>
      <Field
        id={`${id}-url`}
        label={copy.urlLabel}
        hint={copy.urlHint}
        error={error}
        required
      >
        <Input
          ref={urlRef}
          {...fieldIds(`${id}-url`, { hint: copy.urlHint, error })}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          className={COMPACT_INPUT}
          placeholder={copy.urlPlaceholder}
          value={values.url}
          onChange={set("url")}
        />
      </Field>
      <Field
        id={`${id}-text`}
        label={copy.textLabel}
        hint={copy.textHint}
        required={kind === "image"}
      >
        <Input
          {...fieldIds(`${id}-text`, { hint: copy.textHint })}
          className={COMPACT_INPUT}
          autoComplete="off"
          value={values.text}
          onChange={set("text")}
        />
      </Field>
      <Field id={`${id}-caption`} label="Caption (optional)">
        <Input
          {...fieldIds(`${id}-caption`, {})}
          className={COMPACT_INPUT}
          autoComplete="off"
          value={values.caption}
          onChange={set("caption")}
        />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" disabled={!ready} onClick={submit}>
          Insert
        </Button>
      </div>
    </div>
  );
}

/** The "Image from URL" / "Video from URL" dialog. `kind` is `null` while it is closed. */
export function UrlMediaDialog({
  editor,
  kind,
  onClose,
}: {
  editor: Editor;
  kind: UrlMediaKind | null;
  onClose: () => void;
}) {
  const copy = COPY[kind ?? "image"];
  return (
    <Dialog
      open={kind !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={copy.title}
      description={copy.description}
      hideHeader
      size="sm"
      // No dark layer or blur: the author keeps seeing the editor and where the block will land. The page behind is
      // still inert, and a click outside still closes the dialog.
      className="backdrop:bg-transparent backdrop:backdrop-blur-none"
      panelClassName="rounded-2xl shadow-lg"
    >
      {kind ? (
        <UrlMediaForm
          key={kind}
          editor={editor}
          kind={kind}
          onClose={onClose}
        />
      ) : null}
    </Dialog>
  );
}
