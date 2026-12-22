"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { Link2, Link2Off, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { IconButton } from "@/components/ui/button";
import { InputGroup } from "@/components/ui/input-group";
import { AUDIO_MIN, mediaPixels, sideFor } from "@/lib/rich-text/media-size";

import { lockProportions, mediaElement, resizeMedia } from "./media-element";

type Side = "width" | "height";
type Size = Record<Side, number>;

/** The size on screen: what a block without a size of its own has. */
function useShownSize(editor: Editor, pos: number, saved: string) {
  const [shown, setShown] = useState<Size | null>(null);
  useEffect(() => {
    const element = mediaElement(editor.view, pos);
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = element;
      if (width && height) setShown({ width, height });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
    // A saved size redraws the block, which makes a new element.
  }, [editor, pos, saved]);
  return shown;
}

/** Width and height of the selected picture or video, locked together or free. An audio player has a width only. */
export function MediaSizeFields({
  editor,
  pos,
  width,
  height,
  audio,
}: {
  editor: Editor;
  pos: number;
  audio: boolean;
  width: number | null;
  height: number | null;
}) {
  const shown = useShownSize(editor, pos, `${String(width)}x${String(height)}`);
  // Kept with the editor, because dragging a side follows it too.
  const locked = useEditorState({
    editor,
    selector: ({ editor: e }) => e.storage.mediaResize.locked,
  });
  // Every newly selected block starts with its proportions kept.
  useEffect(() => {
    lockProportions(editor, true);
  }, [editor]);
  const [draft, setDraft] = useState<{ side: Side; text: string } | null>(null);
  // Kept from when a field is entered: rounding while typing must not bend it.
  const ratio = useRef(1);
  const saved =
    width !== null && (audio || height !== null)
      ? { width, height: height ?? shown?.height ?? 0 }
      : null;
  const size = saved ?? shown;

  const save = (next: Size | null) => {
    editor.commands.command(({ state, tr }) => {
      resizeMedia(state, tr, pos, next);
      return true;
    });
  };
  const type = (side: Side, text: string) => {
    setDraft({ side, text });
    const value = mediaPixels(text);
    if (value === null || !size || (audio && value < AUDIO_MIN)) return;
    const other = side === "width" ? "height" : "width";
    save({
      ...size,
      [side]: value,
      ...(locked && !audio
        ? { [other]: sideFor(side, value, ratio.current) }
        : {}),
    });
  };
  // Half-typed text stays; once a grip is dragged, the new size takes its place.
  const shownText = (side: Side) => {
    const typed = draft?.side === side ? draft.text : null;
    const value = mediaPixels(typed);
    return typed !== null && (value === null || value === size?.[side])
      ? typed
      : String(size?.[side] ?? "");
  };
  const field = (side: Side) => (
    <InputGroup
      size="sm"
      inputMode="numeric"
      autoComplete="off"
      aria-label={side === "width" ? "Width in pixels" : "Height in pixels"}
      before={side === "width" ? "W" : "H"}
      disabled={!size}
      value={shownText(side)}
      onFocus={() => {
        if (size) ratio.current = size.width / size.height;
      }}
      onChange={(event) => {
        type(side, event.target.value);
      }}
      onBlur={() => {
        setDraft(null);
      }}
      className="min-w-0 flex-1"
    />
  );

  return (
    <div className="flex items-center gap-1.5">
      {field("width")}
      {audio ? null : (
        <>
          {" "}
          <IconButton
            size="icon-xs"
            variant={locked ? "soft" : "ghost"}
            label="Keep proportions"
            aria-pressed={locked}
            title={
              locked
                ? "Proportions are kept. Press to set width and height freely."
                : "Width and height are free. Press to keep proportions."
            }
            onClick={() => {
              lockProportions(editor, !locked);
            }}
          >
            {locked ? (
              <Link2 aria-hidden="true" />
            ) : (
              <Link2Off aria-hidden="true" />
            )}
          </IconButton>
          {field("height")}
        </>
      )}
      <IconButton
        size="icon-xs"
        label={audio ? "Full width" : "Original size"}
        title={audio ? "Full width" : "Original size"}
        disabled={width === null}
        onClick={() => {
          save(null);
        }}
      >
        <RotateCcw aria-hidden="true" />
      </IconButton>
    </div>
  );
}
