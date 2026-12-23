"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { useState } from "react";

import type { RichDoc } from "@/lib/rich-text/schema";
import { cn } from "cn";

import {
  blockCommands,
  type BlockCommand,
  type UrlMediaKind,
} from "./commands";
import { editorExtensions } from "./extensions";
import { SelectionMenus } from "./menus";
import { cleanDoc } from "./clean-doc";
import type { ImportImage, PickMedia, UploadMedia } from "./nodes";
import { cleanPastedHtml, handleDrop, handlePaste } from "./paste";
import { StillEditor } from "./still";
import { Toolbar } from "./toolbar";
import { UrlMediaDialog } from "./url-media-dialog";
import { useEditorFlags } from "./use-editor-flags";
import { useMediaUpload } from "./use-media-upload";

import "./editor.css";

export interface RichTextEditorProps {
  /** The document to start with. The editor owns it afterwards. */
  value: RichDoc | string | null;
  onChange?: (doc: RichDoc) => void;
  onHtmlChange?: (html: string) => void;
  label: string;
  invalid?: boolean;
  /** Opens the media library; without it there are no image or video blocks. */
  pickMedia?: PickMedia;
  /** Stores pasted or dropped files in the library; without it they are ignored. */
  uploadMedia?: UploadMedia;
  /** Stores pictures of a pasted web page, which the server fetches. */
  importImage?: ImportImage;
}

const WORDS_PER_MINUTE = 220;

function Surface({
  editor,
  commands,
  label,
  invalid,
  uploadMedia,
  importImage,
  urlKind,
  onCloseUrl,
}: {
  editor: Editor;
  commands: BlockCommand[];
  label: string;
  invalid?: boolean;
  uploadMedia?: UploadMedia | undefined;
  importImage?: ImportImage | undefined;
  urlKind: UrlMediaKind | null;
  onCloseUrl: () => void;
}) {
  const flags = useEditorFlags(editor);
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  useMediaUpload(editor, uploadMedia, importImage);
  return (
    <div
      className={cn(
        "rte relative rounded-2xl border border-input bg-card transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-focus",
        invalid && "border-error",
      )}
    >
      <Toolbar
        editor={editor}
        flags={flags}
        commands={commands}
        label={label}
      />
      {/* `rich-text` gives the text the same type as the published article. */}
      <div ref={setScroller} className="rich-text max-h-[70vh] overflow-y-auto">
        <EditorContent editor={editor} className="relative" />
      </div>
      {scroller ? (
        <SelectionMenus editor={editor} flags={flags} scroller={scroller} />
      ) : null}
      <UrlMediaDialog editor={editor} kind={urlKind} onClose={onCloseUrl} />
      <p className="rounded-b-[15px] border-t border-border px-3 py-1.5 text-right text-xs text-muted-foreground">
        {flags.words} words ·{" "}
        {Math.max(1, Math.round(flags.words / WORDS_PER_MINUTE))} min read
      </p>
    </div>
  );
}

/** The article editor. Import `RichTextEditorLazy` so pages that never edit do not load it. */
export function RichTextEditor({
  value,
  onChange,
  onHtmlChange,
  label,
  invalid,
  pickMedia,
  uploadMedia,
  importImage,
}: RichTextEditorProps) {
  const [urlKind, setUrlKind] = useState<UrlMediaKind | null>(null);
  const [commands] = useState(() => blockCommands(pickMedia, setUrlKind));
  const editor = useEditor({
    extensions: editorExtensions(commands),
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose min-h-64 px-5 py-3 outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
      },
      ...(uploadMedia
        ? {
            handlePaste: (view, event) => handlePaste(view, event),
            handleDrop: (view, event, _slice, moved) =>
              handleDrop(view, event, moved),
            transformPastedHTML: cleanPastedHtml,
          }
        : {}),
    },
    onUpdate: ({ editor: current }) => {
      onChange?.(cleanDoc(current.getJSON() as RichDoc));
      onHtmlChange?.(current.isEmpty ? "" : current.getHTML());
    },
  });

  if (!editor) return <StillEditor value={value} invalid={invalid} />;
  return (
    <Surface
      editor={editor}
      commands={commands}
      label={label}
      uploadMedia={uploadMedia}
      importImage={importImage}
      urlKind={urlKind}
      onCloseUrl={() => {
        setUrlKind(null);
      }}
      {...(invalid === undefined ? {} : { invalid })}
    />
  );
}
