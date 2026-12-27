"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { formText } from "./form-text";
import { watchLeaving } from "./leave-guard";
import { watchForm } from "./watch-form";

/** Fields a form shows but doesn't own, and whether those have changed. */
export interface UnsavedOptions {
  ignore?: readonly string[];
  also?: boolean;
}

/** After the last key, so a long article isn't read on every one. */
const PAUSE_MS = 250;

/**
 * Whether a form holds something that was not saved yet. While it does, closing
 * the tab or following a link asks first. `markSaved` takes the text
 * that was sent, not what the form holds by the time the answer arrives.
 */
export function useUnsaved(
  ref: RefObject<HTMLFormElement | null>,
  options: UnsavedOptions | undefined,
) {
  const active = options !== undefined;
  const ignore = options?.ignore?.join() ?? "";
  const also = options?.also ?? false;
  const saved = useRef<string | null>(null);
  const [changed, setChanged] = useState(false);
  const alsoRef = useRef(also);
  useEffect(() => {
    alsoRef.current = also;
  }, [also]);

  useEffect(() => {
    const form = ref.current;
    if (!active || !form) return;
    const read = () => formText(form, ignore.split(","));
    saved.current ??= read();
    const differs = () => read() !== saved.current;
    const stop = watchForm(form, PAUSE_MS, () => {
      setChanged(differs());
    });
    const release = watchLeaving(() => alsoRef.current || differs());
    return () => {
      stop();
      release();
    };
  }, [active, ignore, ref]);

  return {
    unsaved: active && (changed || also),
    read: () => (ref.current ? formText(ref.current, ignore.split(",")) : ""),
    markSaved: (text: string) => {
      saved.current = text;
      setChanged(
        ref.current !== null &&
          formText(ref.current, ignore.split(",")) !== text,
      );
    },
  };
}
