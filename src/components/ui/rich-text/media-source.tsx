"use client";

import type { Editor } from "@tiptap/core";
import { Images } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

import type { EditorMediaKind, PickMedia } from "./nodes";
import { replaceMedia } from "./replace-media";

const NAMES: Record<string, string> = {
  mediaImage: "Image",
  mediaVideo: "Video",
  videoEmbed: "Video",
  audioFile: "Audio",
};

const KINDS: Record<string, EditorMediaKind> = {
  mediaImage: "IMAGE",
  audioFile: "AUDIO",
};

/** Where the selected picture or player comes from: type another address, or choose another file. */
export function MediaSource({
  editor,
  pos,
  type,
  src,
  pickMedia,
}: {
  editor: Editor;
  pos: number;
  type: string;
  src: string;
  pickMedia?: PickMedia | undefined;
}) {
  const id = useId();
  const name = NAMES[type] ?? "File";
  // One pasted a moment ago shows its `blob:` address, which ends with the page.
  const saved = /^(?:https?:|blob:|\/)/i.test(src) ? src : "";
  const [text, setText] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const change = async () => {
    if (loading || text.trim() === saved) return;
    if (!text.trim()) {
      // Emptied and left: the picture stays, so its address comes back.
      setText(saved);
      setError(null);
      return;
    }
    setLoading(true);
    setError(await replaceMedia(editor, pos, text));
    setLoading(false);
  };
  const choose = async () => {
    const file = await pickMedia?.(KINDS[type] ?? "VIDEO");
    if (!file) return;
    setLoading(true);
    setError(await replaceMedia(editor, pos, file.src, file));
    setLoading(false);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <Input
          size="sm"
          className="min-w-0 flex-1"
          aria-label={`${name} link`}
          placeholder={`${name} link`}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-busy={loading}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          onBlur={() => void change()}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            void change();
          }}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!pickMedia || loading}
          aria-label="Choose from media library"
          title={
            pickMedia
              ? "Choose from media library"
              : "The media library is not connected here"
          }
          onClick={() => void choose()}
          className="shrink-0"
        >
          <Images aria-hidden="true" />
          Library
        </Button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="px-1 text-xs text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
