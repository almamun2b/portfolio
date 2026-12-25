"use client";

import type { Editor } from "@tiptap/core";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { CircleCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { themeBackgrounds } from "@/lib/brand-colors";
import { checkA11y, type CheckNode } from "@/lib/rich-text/a11y";

/** Selects the block or puts the cursor in the words, and scrolls to it. */
function goTo(editor: Editor, pos: number) {
  const { state, view } = editor;
  const node = state.doc.nodeAt(pos);
  const selection =
    node && !node.isText && node.isAtom
      ? NodeSelection.create(state.doc, pos)
      : TextSelection.near(state.doc.resolve(node?.isText ? pos : pos + 1));
  view.dispatch(state.tr.setSelection(selection));
  view.focus();
  const { node: at } = view.domAtPos(selection.from);
  (at instanceof Element ? at : at.parentElement)?.scrollIntoView({
    block: "center",
  });
}

/** Lists what would keep someone from reading the article, each with the way to it. */
export function CheckDialog({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const [issues] = useState(() =>
    checkA11y(editor.state.doc as unknown as CheckNode, themeBackgrounds),
  );
  return (
    <Dialog
      open
      onOpenChange={onClose}
      title="Accessibility check"
      description={
        issues.length
          ? `${issues.length} ${issues.length === 1 ? "thing" : "things"} to look at.`
          : "Pictures, headings, links, tables and colours."
      }
      size="md"
    >
      {issues.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {issues.map((issue, i) => (
            <li key={i} className="flex items-start gap-4 py-3">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{issue.title}</p>
                {issue.about ? (
                  <p className="truncate text-muted-foreground">
                    “{issue.about}”
                  </p>
                ) : null}
                <p className="mt-0.5 text-muted-foreground">{issue.help}</p>
              </div>
              <Button
                size="xs"
                variant="outline"
                aria-label={`Go to: ${issue.title}`}
                onClick={() => {
                  onClose();
                  requestAnimationFrame(() => {
                    goTo(editor, issue.pos);
                  });
                }}
              >
                Go to
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2.5 py-4 text-sm">
          <CircleCheck aria-hidden="true" className="size-5 text-success" />
          Nothing found.
        </p>
      )}
    </Dialog>
  );
}
