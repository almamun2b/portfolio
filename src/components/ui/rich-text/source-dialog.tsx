"use client";

import type { Editor } from "@tiptap/core";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/field";
import { formatHtml } from "@/lib/rich-text/format-html";

/** The article as HTML, to read, copy or change. */
export function SourceDialog({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const [start] = useState(() => formatHtml(editor.getHTML()));
  const [html, setHtml] = useState(start);
  return (
    <Dialog
      open
      onOpenChange={onClose}
      title="Source code"
      description="Tags and styles the editor doesn't know are left out."
      size="lg"
    >
      <div className="flex flex-col gap-4">
        <Textarea
          aria-label="HTML"
          data-autofocus=""
          spellCheck={false}
          wrap="soft"
          value={html}
          onChange={(event) => {
            setHtml(event.target.value);
          }}
          className="h-[min(32rem,60dvh)] font-mono text-xs"
        />
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={html === start}
            onClick={() => {
              onClose();
              requestAnimationFrame(() => {
                editor
                  .chain()
                  .setContent(html, { emitUpdate: true })
                  .focus("start")
                  .run();
              });
            }}
          >
            Apply
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
