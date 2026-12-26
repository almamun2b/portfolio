"use client";

import type { Editor } from "@tiptap/core";
import { lazy, Suspense } from "react";

import { LinkDialog } from "./link-dialog";
import type { RenderPreview } from "./preview-dialog";
import type { DialogName } from "./toolbar-items";

// Each comes with its own code, the first time it is opened.
const SymbolDialog = lazy(() =>
  import("./symbol-dialog").then((m) => ({ default: m.SymbolDialog })),
);
const SourceDialog = lazy(() =>
  import("./source-dialog").then((m) => ({ default: m.SourceDialog })),
);
const PreviewDialog = lazy(() =>
  import("./preview-dialog").then((m) => ({ default: m.PreviewDialog })),
);
const CheckDialog = lazy(() =>
  import("./check-dialog").then((m) => ({ default: m.CheckDialog })),
);

/** The window that is open, if any. */
export function ToolDialogs({
  editor,
  name,
  renderPreview,
  onClose,
}: {
  editor: Editor;
  name: DialogName | null;
  renderPreview?: RenderPreview | undefined;
  onClose: () => void;
}) {
  const props = { editor, onClose };
  return (
    <Suspense>
      {name === "link" ? <LinkDialog {...props} /> : null}
      {name === "characters" || name === "emoji" ? (
        <SymbolDialog {...props} kind={name} />
      ) : null}
      {name === "source" ? <SourceDialog {...props} /> : null}
      {name === "preview" && renderPreview ? (
        <PreviewDialog {...props} render={renderPreview} />
      ) : null}
      {name === "check" ? <CheckDialog {...props} /> : null}
    </Suspense>
  );
}
