"use client";

import type { Editor } from "@tiptap/core";

import { Dialog } from "@/components/ui/dialog";
import { SymbolPanel } from "@/components/ui/symbol-picker";
import type { SymbolKind } from "@/lib/symbols/symbols";

/** "Special character" and "Emoji": the shared list in a window, which puts the chosen one at the cursor. */
export function SymbolDialog({
  editor,
  kind,
  onClose,
}: {
  editor: Editor;
  kind: SymbolKind;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={onClose}
      title={kind === "emoji" ? "Emoji" : "Special character"}
      size="md"
    >
      <SymbolPanel
        kind={kind}
        onPick={(char) => {
          onClose();
          requestAnimationFrame(() => {
            editor
              .chain()
              .focus()
              .insertContent({ type: "text", text: char })
              .run();
          });
        }}
      />
    </Dialog>
  );
}
