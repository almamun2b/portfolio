"use client";

import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { CellSelection } from "@tiptap/pm/tables";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ALT_LABEL } from "@/lib/alt-text";

import { cn } from "cn";
import { Link2, RemoveFormatting } from "lucide-react";
import { useEffect, useRef } from "react";

import { selectedMedia } from "./align";
import { clearFormat } from "./clear-format";
import { CodeLanguage } from "./code-language";
import { MarkButtons } from "./mark-buttons";
import { isAudio } from "./media-element";
import { MediaSizeFields } from "./media-size-fields";
import { MediaSource } from "./media-source";
import { atSelection, menuPlace, withGap } from "./menu-place";
import { isBusy, type PickMedia } from "./nodes";
import { TableButtons } from "./table-buttons";
import { ToolbarButton } from "./toolbar-button";
import type { EditorFlags } from "./use-editor-flags";

const SHORT_MARKS = [
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "highlight",
];
const BOX =
  "z-30 flex items-center gap-1 overflow-y-auto overscroll-contain rounded-xl border border-border-strong bg-popover p-1 shadow-card backdrop-blur-xl";

const MENUS = ["text-menu", "table-menu", "code-menu", "media-menu"];

const around = (element: Element | null, gap: number, beside?: number) =>
  element && withGap(() => element.getBoundingClientRect(), gap, beside);

const inCells = (editor: Editor) =>
  editor.state.selection instanceof CellSelection;

/** The selected picture or player itself: its block is as wide as the text. */
const mediaBox = (editor: Editor) => {
  const figure = editor.view.nodeDOM(editor.state.selection.from);
  return figure instanceof Element
    ? figure.querySelector("img, video, iframe, audio")
    : null;
};

/** The table the cursor is in. */
const tableAt = (editor: Editor) => {
  const { node } = editor.view.domAtPos(editor.state.selection.from);
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest("table") ?? null;
};

type MediaText = "alt" | "title" | "caption" | "failed";
type SelectedMedia = Record<MediaText | "type" | "src", string> &
  Record<"width" | "height", number | null> & { pos: number; busy: boolean };

/** One line of words, with its name in front: a placeholder is gone once something is typed. */
function MediaWords({
  name,
  label = name,
  above = false,
  placeholder,
  value,
  onChange,
}: {
  name: string;
  /** When it has to say more than `name`, which it starts with or holds. */
  label?: string;
  /** A long name has a line of its own. */
  above?: boolean;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div
      className={cn("flex", above ? "flex-col gap-1" : "items-center gap-2")}
    >
      <span
        aria-hidden="true"
        className={cn(
          "shrink-0 pl-1 text-xs font-medium text-muted-foreground",
          !above && "w-14",
        )}
      >
        {name}
      </span>
      <Input
        size="sm"
        className={above ? "w-full" : "min-w-0 flex-1"}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}

function MediaFields({
  editor,
  media,
  pickMedia,
  set,
}: {
  editor: Editor;
  media: SelectedMedia | null;
  pickMedia: PickMedia | undefined;
  set: (name: MediaText, value: string) => void;
}) {
  if (!media) return null;
  return (
    <div
      className="flex flex-col gap-2"
      onKeyDown={(event) => {
        // The menu lies inside the post's form, which Enter would send.
        if (event.key === "Enter" && event.target instanceof HTMLInputElement)
          event.preventDefault();
      }}
    >
      {media.failed ? (
        <div className="flex items-center justify-between gap-2 px-1 text-xs text-error">
          <span className="truncate">{media.failed}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              set("failed", "");
            }}
          >
            Try again
          </Button>
        </div>
      ) : null}
      {/* Not while a pasted picture is on its way to the library. */}
      {media.busy ? null : (
        <MediaSource
          key={`${String(media.pos)} ${media.src}`}
          editor={editor}
          pos={media.pos}
          type={media.type}
          src={media.src}
          pickMedia={pickMedia}
        />
      )}
      {media.type === "mediaImage" ? (
        <MediaWords
          name={ALT_LABEL}
          above
          placeholder="Say what the image shows"
          value={media.alt}
          onChange={(value) => {
            set("alt", value);
          }}
        />
      ) : null}
      {media.type === "videoEmbed" || media.type === "audioFile" ? (
        <MediaWords
          name="Title"
          label={`${isAudio(media.type) ? "Audio" : "Video"} title for screen readers`}
          placeholder={`Title of the ${isAudio(media.type) ? "audio" : "video"}`}
          value={media.title}
          onChange={(value) => {
            set("title", value);
          }}
        />
      ) : null}
      <MediaWords
        name="Caption"
        placeholder="Shown under it (optional)"
        value={media.caption}
        onChange={(value) => {
          set("caption", value);
        }}
      />
      {media.failed ? null : (
        <MediaSizeFields
          key={media.pos}
          editor={editor}
          pos={media.pos}
          audio={isAudio(media.type)}
          width={media.width}
          height={media.height}
        />
      )}
    </div>
  );
}

/** Over selected text: the common marks. Over an image or video: its address, description, caption and size. */
export function SelectionMenus({
  editor,
  flags,
  scroller,
  pickMedia,
  onLink,
}: {
  editor: Editor;
  flags: EditorFlags;
  /** The part of the editor that scrolls. */
  scroller: HTMLElement;
  pickMedia: PickMedia | undefined;
  onLink: () => void;
}) {
  // Beside the scrolling part, not in it, so its edge can't cut a menu off. The
  // menus keep to that part all the same (menuPlace), and leave with their target.
  const outside = {
    editor,
    appendTo: () => scroller.parentElement ?? document.body,
  };
  const place = menuPlace(scroller);
  // The library follows the text's own window; the page can scroll as well.
  useEffect(() => {
    let frame = 0;
    const follow = ({ target }: Event) => {
      if (target === scroller || !(target instanceof Node)) return;
      if (!target.contains(scroller)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (editor.isDestroyed) return;
        const { tr } = editor.state;
        for (const key of MENUS) tr.setMeta(key, "updatePosition");
        editor.view.dispatch(tr);
      });
    };
    const how = { capture: true, passive: true };
    window.addEventListener("scroll", follow, how);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow, how);
    };
  }, [editor, scroller]);
  const entered = useRef(false);
  useEffect(() => {
    const enter = () => {
      entered.current = true;
    };
    if (editor.isFocused) enter();
    editor.on("focus", enter);
    return () => {
      editor.off("focus", enter);
    };
  }, [editor]);
  const media: SelectedMedia | null = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const node = selectedMedia(e);
      return node
        ? {
            type: node.type.name,
            pos: e.state.selection.from,
            src: String(node.attrs.src ?? ""),
            busy: isBusy(node.attrs),
            width: (node.attrs.width ?? null) as number | null,
            height: (node.attrs.height ?? null) as number | null,
            alt: String(node.attrs.alt ?? ""),
            title: String(node.attrs.title ?? ""),
            caption: String(node.attrs.caption),
            failed: String(node.attrs.failed ?? ""),
          }
        : null;
    },
  });
  const set = (name: MediaText, value: string) => {
    const { from } = editor.state.selection;
    editor.commands.command(({ tr }) => {
      tr.setNodeAttribute(from, name, value);
      tr.setSelection(NodeSelection.create(tr.doc, from));
      return true;
    });
  };

  return (
    <>
      <BubbleMenu
        {...outside}
        pluginKey="text-menu"
        className={BOX}
        getReferencedVirtualElement={() => atSelection(editor, 8)}
        options={place}
        shouldShow={({ editor: e, from, to }) =>
          from !== to &&
          !selectedMedia(e) &&
          !inCells(e) &&
          !e.isActive("codeBlock")
        }
      >
        <MarkButtons editor={editor} flags={flags} only={SHORT_MARKS} />
        <ToolbarButton
          icon={Link2}
          label="Link"
          shortcut="Mod+K"
          active={flags.link}
          onClick={onLink}
        />
        <ToolbarButton
          icon={RemoveFormatting}
          label="Clear formatting"
          shortcut="Mod+\\"
          onClick={() => clearFormat(editor)}
        />
      </BubbleMenu>
      <BubbleMenu
        {...outside}
        pluginKey="table-menu"
        className={`${BOX} max-w-[min(28rem,calc(100vw-6rem))] flex-wrap`}
        // On the table's top edge, so it never hides what is in the cells.
        getReferencedVirtualElement={() => around(tableAt(editor), 6)}
        options={menuPlace(scroller, "top-end")}
        shouldShow={({ editor: e, from, to }) =>
          (from === to || inCells(e)) && e.isActive("table")
        }
      >
        <TableButtons editor={editor} />
      </BubbleMenu>
      <BubbleMenu
        {...outside}
        pluginKey="code-menu"
        className={BOX}
        getReferencedVirtualElement={() => atSelection(editor, 8)}
        options={place}
        shouldShow={({ editor: e, from, to }) =>
          from === to && e.isActive("codeBlock")
        }
      >
        {flags.codeLanguage === null ? null : (
          <CodeLanguage editor={editor} value={flags.codeLanguage} />
        )}
      </BubbleMenu>
      <BubbleMenu
        {...outside}
        pluginKey="media-menu"
        // Clear of the handles that size it.
        getReferencedVirtualElement={() => around(mediaBox(editor), 14, 14)}
        options={menuPlace(scroller, "top", true)}
        className={`${BOX} max-w-[min(21rem,calc(100vw-6rem))] flex-col items-stretch gap-2 p-2`}
        // A post that starts with a picture opens with it selected; its menu
        // waits until the author has been in the text.
        shouldShow={({ editor: e }) =>
          entered.current && Boolean(selectedMedia(e))
        }
      >
        <MediaFields
          editor={editor}
          media={media}
          pickMedia={pickMedia}
          set={set}
        />
      </BubbleMenu>
    </>
  );
}
