import type { Editor } from "@tiptap/core";

import { acceptFor } from "@/lib/media/rules";

import type { EditorMediaKind } from "./nodes";
import { insertFiles } from "./paste";
import type { WaitingFiles } from "./waiting-files";

/**
 * Opens the device's own file window and puts what is chosen at the cursor.
 * Call it from a press or a key: browsers open the window only then.
 */
export function pickFiles(
  editor: Editor,
  kind: EditorMediaKind,
  waiting: WaitingFiles,
) {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.accept = acceptFor([kind]);
  input.hidden = true;
  input.addEventListener("change", () => {
    input.remove();
    if (editor.isDestroyed) return;
    const { view } = editor;
    insertFiles(
      view,
      [...(input.files ?? [])],
      view.state.selection.to,
      waiting,
      [kind],
    );
    view.focus();
  });
  input.addEventListener("cancel", () => {
    input.remove();
    if (!editor.isDestroyed) editor.view.focus();
  });
  // Outside the post's form, so it is never sent with it.
  document.body.append(input);
  input.click();
}
