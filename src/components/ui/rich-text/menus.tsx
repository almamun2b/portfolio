"use client";

import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

import { CodeLanguage } from "./code-language";
import { LinkControl } from "./link-control";
import { MarkButtons } from "./mark-buttons";
import { isSizable } from "./media-element";
import { MediaSizeFields } from "./media-size-fields";
import { TableButtons } from "./table-buttons";
import type { EditorFlags } from "./use-editor-flags";

const MEDIA = ["mediaImage", "mediaVideo", "videoEmbed", "audioFile"];
const SHORT_MARKS = ["bold", "italic", "underline", "highlight"];
const BOX =
  "z-30 flex items-center gap-1 rounded-xl border border-border-strong bg-popover p-1 shadow-card backdrop-blur-xl";

const selectedMedia = (editor: Editor) => {
  const { selection } = editor.state;
  return selection instanceof NodeSelection &&
    MEDIA.includes(selection.node.type.name)
    ? selection.node
    : null;
};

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
type SelectedMedia = Record<MediaText | "type", string> &
  Record<"width" | "height", number | null> & { pos: number };

function MediaFields({
  editor,
  media,
  set,
}: {
  editor: Editor;
  media: SelectedMedia | null;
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
      {media.type === "mediaImage" ? (
        <Input
          aria-label="Image description for screen readers"
          placeholder="Describe the image"
          value={media.alt}
          onChange={(event) => {
            set("alt", event.target.value);
          }}
        />
      ) : null}
      {media.type === "videoEmbed" || media.type === "audioFile" ? (
        <Input
          aria-label={`${media.type === "audioFile" ? "Audio" : "Video"} title for screen readers`}
          placeholder={`Title of the ${media.type === "audioFile" ? "audio" : "video"}`}
          value={media.title}
          onChange={(event) => {
            set("title", event.target.value);
          }}
        />
      ) : null}
      <Input
        aria-label="Caption"
        placeholder="Caption (optional)"
        value={media.caption}
        onChange={(event) => {
          set("caption", event.target.value);
        }}
      />
      {isSizable(media.type) && !media.failed ? (
        <MediaSizeFields
          key={media.pos}
          editor={editor}
          pos={media.pos}
          width={media.width}
          height={media.height}
        />
      ) : null}
    </div>
  );
}

/** Over selected text: the common marks. Over an image or video: its description, caption and size. */
export function SelectionMenus({
  editor,
  flags,
  scroller,
}: {
  editor: Editor;
  flags: EditorFlags;
  /** The part of the editor that scrolls. */
  scroller: HTMLElement;
}) {
  // Beside the scrolling part, not in it, so its edge can't cut a menu off. The
  // menus still keep to that part where they fit, and leave with their target.
  const outside = {
    editor,
    appendTo: () => scroller.parentElement ?? document.body,
  };
  const position = {
    placement: "top",
    offset: 8,
    flip: { boundary: scroller },
    shift: { padding: 8 },
    hide: { boundary: scroller },
    scrollTarget: scroller,
  } as const;
  const media: SelectedMedia | null = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const node = selectedMedia(e);
      return node
        ? {
            type: node.type.name,
            pos: e.state.selection.from,
            width: node.attrs.width as number | null,
            height: node.attrs.height as number | null,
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
        options={position}
        shouldShow={({ editor: e, from, to }) =>
          from !== to && !selectedMedia(e) && !e.isActive("codeBlock")
        }
      >
        <MarkButtons editor={editor} flags={flags} only={SHORT_MARKS} />
        <LinkControl editor={editor} active={flags.link} />
      </BubbleMenu>
      <BubbleMenu
        {...outside}
        pluginKey="table-menu"
        className={BOX}
        // On the table's top edge, so it never hides what is in the cells.
        getReferencedVirtualElement={() => tableAt(editor)}
        options={{ ...position, placement: "top-end", offset: 6 }}
        shouldShow={({ editor: e, from, to }) =>
          from === to && e.isActive("table")
        }
      >
        <TableButtons editor={editor} />
      </BubbleMenu>
      <BubbleMenu
        {...outside}
        pluginKey="code-menu"
        className={BOX}
        options={position}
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
        // Above the picture or video; it drops below only when there is no room above.
        getReferencedVirtualElement={() => mediaBox(editor)}
        options={{ ...position, offset: 14 }}
        className={`${BOX} max-w-[min(21rem,calc(100vw-2rem))] flex-col items-stretch gap-2 p-2`}
        shouldShow={({ editor: e }) => Boolean(selectedMedia(e))}
      >
        <MediaFields editor={editor} media={media} set={set} />
      </BubbleMenu>
    </>
  );
}
