import type { Editor } from "@tiptap/core";

import { MARKS } from "./marks";
import { ToolbarButton } from "./toolbar-button";
import type { EditorFlags } from "./use-editor-flags";

export function MarkButtons({
  editor,
  flags,
  only,
}: {
  editor: Editor;
  flags: EditorFlags;
  /** The short list for the selection menu. */
  only?: readonly string[];
}) {
  return MARKS.filter(([mark]) => !only || only.includes(mark)).map(
    ([mark, label, icon, shortcut]) => (
      <ToolbarButton
        key={mark}
        icon={icon}
        label={label}
        shortcut={shortcut}
        active={flags[mark]}
        onClick={() => editor.chain().focus().toggleMark(mark).run()}
      />
    ),
  );
}
