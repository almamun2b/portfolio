import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

import { colorOf } from "@/lib/rich-text/colors";
import { fontSizeOf } from "@/lib/rich-text/schema";

import { currentSide } from "./align";
import { blockFormat } from "./block-format";
import { isPainting } from "./format-painter";
import { currentList } from "./lists";
import { isBusy } from "./nodes";

/** The size, in px, the text at the cursor is drawn at (what the block's own style gives it). */
function blockFontSize(e: Editor): number | null {
  try {
    const { node } = e.view.domAtPos(e.state.selection.from);
    const el = node instanceof Element ? node : node.parentElement;
    const px = el
      ? Number.parseFloat(getComputedStyle(el).fontSize)
      : Number.NaN;
    return Number.isNaN(px) ? null : Math.round(px * 10) / 10;
  } catch {
    return null;
  }
}

/** A picture or video is being fetched or sent. */
function isUploading(e: Editor) {
  let found = false;
  e.state.doc.descendants((node) => {
    if (isBusy(node.attrs)) found = true;
    return !found && !node.isTextblock;
  });
  return found;
}

/** What the toolbar needs to know about the cursor; re-renders only when one of these changes. */
export function useEditorFlags(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const level = [1, 2, 3, 4].find((n) =>
        e.isActive("heading", { level: n }),
      );
      return {
        block: level ? `h${level}` : e.isActive("lede") ? "lede" : "paragraph",
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        code: e.isActive("code"),
        highlight: e.isActive("highlight"),
        subscript: e.isActive("subscript"),
        superscript: e.isActive("superscript"),
        link: e.isActive("link"),
        fontSize: fontSizeOf(e.getAttributes("textStyle").fontSize),
        fontSizeAuto: blockFontSize(e),
        fontFamily: e.getAttributes("textStyle").fontFamily as string | null,
        ink: colorOf("ink", e.getAttributes("textStyle").color),
        mark: colorOf("mark", e.getAttributes("highlight").color),
        side: currentSide(e),
        ...blockFormat(e.state),
        ...currentList(e.state),
        blockquote: e.isActive("blockquote"),
        table: e.isActive("table"),
        codeLanguage: e.isActive("codeBlock")
          ? ((e.getAttributes("codeBlock").language as string | null) ?? "")
          : null,
        selected: !e.state.selection.empty,
        painting: isPainting(e),
        uploading: isUploading(e),
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
        words: e.storage.characterCount.words(),
      };
    },
  });
}

export type EditorFlags = ReturnType<typeof useEditorFlags>;
