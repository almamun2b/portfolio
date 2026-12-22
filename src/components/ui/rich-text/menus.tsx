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

/** The table the cursor is in. */
const tableAt = (editor: Editor) => {
  const { node } = editor.view.domAtPos(editor.state.selection.from);
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest("table") ?? null;
};

/** Over selected text: the common marks. Over an image or video: its description and caption. */
export function SelectionMenus({
  editor,
  flags,
}: {
  editor: Editor;
  flags: EditorFlags;
}) {
  const media = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const node = selectedMedia(e);
      return node
        ? {
            type: node.type.name,
            alt: String(node.attrs.alt ?? ""),
            title: String(node.attrs.title ?? ""),
            caption: String(node.attrs.caption),
            failed: String(node.attrs.failed ?? ""),
          }
        : null;
    },
  });
  const set = (name: "alt" | "title" | "caption" | "failed", value: string) => {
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
        editor={editor}
        pluginKey="text-menu"
        className={BOX}
        shouldShow={({ editor: e, from, to }) =>
          from !== to && !selectedMedia(e) && !e.isActive("codeBlock")
        }
      >
        <MarkButtons editor={editor} flags={flags} only={SHORT_MARKS} />
        <LinkControl editor={editor} active={flags.link} />
      </BubbleMenu>
      <BubbleMenu
        editor={editor}
        pluginKey="table-menu"
        className={BOX}
        // On the table's top edge, so it never hides what is in the cells.
        getReferencedVirtualElement={() => tableAt(editor)}
        options={{
          placement: "top-end",
          offset: 6,
          flip: true,
          shift: { padding: 8 },
        }}
        shouldShow={({ editor: e, from, to }) =>
          from === to && e.isActive("table")
        }
      >
        <TableButtons editor={editor} />
      </BubbleMenu>
      <BubbleMenu
        editor={editor}
        pluginKey="code-menu"
        className={BOX}
        shouldShow={({ editor: e, from, to }) =>
          from === to && e.isActive("codeBlock")
        }
      >
        {flags.codeLanguage === null ? null : (
          <CodeLanguage editor={editor} value={flags.codeLanguage} />
        )}
      </BubbleMenu>
      <BubbleMenu
        editor={editor}
        pluginKey="media-menu"
        // Above the picture or video; it drops below only when there is no room above.
        options={{
          placement: "top",
          offset: 8,
          flip: true,
          shift: { padding: 8 },
        }}
        className={`${BOX} w-80 flex-col items-stretch gap-2 p-2`}
        shouldShow={({ editor: e }) => Boolean(selectedMedia(e))}
      >
        {media?.failed ? (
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
        {media?.type === "mediaImage" ? (
          <Input
            aria-label="Image description for screen readers"
            placeholder="Describe the image"
            value={media.alt}
            onChange={(event) => {
              set("alt", event.target.value);
            }}
          />
        ) : null}
        {media?.type === "videoEmbed" || media?.type === "audioFile" ? (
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
          value={media?.caption ?? ""}
          onChange={(event) => {
            set("caption", event.target.value);
          }}
        />
      </BubbleMenu>
    </>
  );
}
