import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

import { fontSizeOf } from "@/lib/rich-text/schema";

import { isAligned } from "./align";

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
        left: isAligned(e, "left"),
        center: isAligned(e, "center"),
        right: isAligned(e, "right"),
        bulletList: e.isActive("bulletList"),
        orderedList: e.isActive("orderedList"),
        taskList: e.isActive("taskList"),
        blockquote: e.isActive("blockquote"),
        table: e.isActive("table"),
        codeLanguage: e.isActive("codeBlock")
          ? ((e.getAttributes("codeBlock").language as string | null) ?? "")
          : null,
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
        words: e.storage.characterCount.words(),
      };
    },
  });
}

export type EditorFlags = ReturnType<typeof useEditorFlags>;
