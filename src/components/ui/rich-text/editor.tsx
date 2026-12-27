"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/core";
import { useRef, useState, type RefObject } from "react";

import type { RichDoc } from "@/lib/rich-text/schema";
import { cn } from "cn";

import { blockCommands, type BlockCommand } from "./commands";
import { editorExtensions } from "./extensions";
import { FindPanel } from "./find-panel";
import type { UrlMediaKind } from "./media-commands";
import { SelectionMenus } from "./menus";
import { cleanDoc } from "./clean-doc";
import type { PickMedia, UploadMedia, UploadWaiting } from "./nodes";
import {
  cleanPastedHtml,
  dropForeignStyles,
  handleDrop,
  handlePaste,
} from "./paste";
import type { RenderPreview } from "./preview-dialog";
import { StillEditor } from "./still";
import { ToolDialogs } from "./tool-dialogs";
import { Toolbar } from "./toolbar";
import { UrlMediaDialog } from "./url-media-dialog";
import { useEditorFlags } from "./use-editor-flags";
import { useEditorTools } from "./use-editor-tools";
import { useWaitingMedia } from "./use-waiting-media";
import { WaitingFiles } from "./waiting-files";

import "./editor.css";

export interface RichTextEditorProps {
  /** The document to start with. The editor owns it afterwards. */
  value: RichDoc | string | null;
  onChange?: (doc: RichDoc) => void;
  onHtmlChange?: (html: string) => void;
  label: string;
  /** The language it is written in, when that isn't the page's. */
  lang?: string | undefined;
  invalid?: boolean;
  /** The id of the message that says what is wrong. */
  describedBy?: string | undefined;
  /** Opens the media library; without it that choice is off. */
  pickMedia?: PickMedia;
  /** Stores one file in the library; without it files of the device can't be added. */
  uploadMedia?: UploadMedia;
  /** Gets what sends the pasted and dropped files; call it when the text is saved. */
  uploadRef?: RefObject<UploadWaiting | null>;
  /** Cleans the HTML the way saving does; without it there is no preview. */
  renderPreview?: RenderPreview;
}

const WORDS_PER_MINUTE = 220;

function Surface({
  editor,
  commands,
  label,
  invalid,
  pickMedia,
  uploadMedia,
  uploadRef,
  files,
  renderPreview,
  urlKind,
  onCloseUrl,
}: {
  editor: Editor;
  commands: BlockCommand[];
  label: string;
  invalid?: boolean;
  pickMedia?: PickMedia | undefined;
  uploadMedia?: UploadMedia | undefined;
  uploadRef?: RefObject<UploadWaiting | null> | undefined;
  files: WaitingFiles;
  renderPreview?: RenderPreview | undefined;
  urlKind: UrlMediaKind | null;
  onCloseUrl: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const flags = useEditorFlags(editor);
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const tools = useEditorTools({
    ref,
    editor,
    flags,
    commands,
    canPreview: renderPreview !== undefined,
  });
  const { full, finding, open } = tools.context;
  useWaitingMedia(editor, files, uploadMedia, uploadRef);
  return (
    <div
      ref={ref}
      {...(full
        ? {
            popover: "manual" as const,
            role: "dialog",
            "aria-modal": true,
            "aria-label": `${label}: full screen`,
          }
        : {})}
      onKeyDown={tools.onKeyDown}
      onKeyDownCapture={tools.onEscape}
      className={cn(
        // The text scrolls by itself: what changes in it never moves the page.
        "rte relative rounded-2xl border border-input bg-card text-foreground transition-[border-color,box-shadow] [overflow-anchor:none] focus-within:border-primary focus-within:shadow-focus",
        invalid && "border-error",
        full &&
          "fixed inset-0 m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden rounded-none border-0 bg-background p-0 focus-within:shadow-none",
      )}
    >
      <Toolbar
        context={tools.context}
        label={label}
        onInk={tools.setInk}
        onMark={tools.setMark}
      />
      {finding ? <FindPanel editor={editor} onClose={tools.closeFind} /> : null}
      {/* `rich-text` gives the text the same type as the published article. */}
      <div
        ref={setScroller}
        className={cn(
          "rich-text overflow-y-auto",
          full ? "min-h-0 flex-1" : "max-h-[70vh]",
        )}
      >
        <EditorContent
          editor={editor}
          className={cn("relative", full && "mx-auto max-w-[54rem]")}
        />
      </div>
      {scroller ? (
        <SelectionMenus
          editor={editor}
          flags={flags}
          scroller={scroller}
          pickMedia={pickMedia}
          onLink={() => {
            open("link");
          }}
        />
      ) : null}
      <UrlMediaDialog editor={editor} kind={urlKind} onClose={onCloseUrl} />
      <ToolDialogs
        editor={editor}
        name={tools.dialog}
        renderPreview={renderPreview}
        onClose={tools.closeDialog}
      />
      <div className="flex items-center justify-between gap-4 rounded-b-[15px] border-t border-border px-3 py-1.5 text-xs text-muted-foreground">
        <p role="status" className="min-w-0 truncate">
          {flags.painting
            ? "Select the text to give this formatting to. Esc cancels."
            : ""}
        </p>
        <p className="shrink-0">
          {flags.words} words ·{" "}
          {Math.max(1, Math.round(flags.words / WORDS_PER_MINUTE))} min read
        </p>
      </div>
    </div>
  );
}

/** The article editor. Import `RichTextEditorLazy` so pages that never edit do not load it. */
export function RichTextEditor({
  value,
  onChange,
  onHtmlChange,
  label,
  lang,
  invalid,
  describedBy,
  pickMedia,
  uploadMedia,
  uploadRef,
  renderPreview,
}: RichTextEditorProps) {
  const [urlKind, setUrlKind] = useState<UrlMediaKind | null>(null);
  const [files] = useState(() => new WaitingFiles());
  const [commands] = useState(() =>
    blockCommands({
      files: uploadMedia ? files : undefined,
      pick: pickMedia,
      openUrl: setUrlKind,
    }),
  );
  // Next keeps a page you leave, but its editor goes; coming back starts a new
  // one, which goes on with this.
  const left = useRef<JSONContent>(null);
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
        ...(lang ? { lang } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      },
      ...(uploadMedia
        ? {
            handlePaste: (view, event) => handlePaste(view, event, files),
            handleDrop: (view, event, _slice, moved) =>
              handleDrop(view, event, moved, files),
            transformPastedHTML: (html) =>
              cleanPastedHtml(dropForeignStyles(html), files),
          }
        : { transformPastedHTML: dropForeignStyles }),
    },
    onBeforeCreate: ({ editor: next }) => {
      if (left.current) next.options.content = left.current;
      next.on("destroy", () => {
        left.current = next.getJSON();
      });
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
      pickMedia={pickMedia}
      uploadMedia={uploadMedia}
      uploadRef={uploadRef}
      files={files}
      renderPreview={renderPreview}
      urlKind={urlKind}
      onCloseUrl={() => {
        setUrlKind(null);
      }}
      {...(invalid === undefined ? {} : { invalid })}
    />
  );
}
