"use client";

import { lazy, Suspense, useSyncExternalStore } from "react";

import type { RichTextEditorProps } from "./editor";
import { StillEditor } from "./still";

const RichTextEditor = lazy(() =>
  import("./editor").then((m) => ({ default: m.RichTextEditor })),
);

const never = () => () => undefined;

/** The editor's code loads after the page; until then the text itself is there. */
export function RichTextEditorLazy(props: RichTextEditorProps) {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const still = <StillEditor value={props.value} invalid={props.invalid} />;
  return inBrowser ? (
    <Suspense fallback={still}>
      <RichTextEditor {...props} />
    </Suspense>
  ) : (
    still
  );
}
