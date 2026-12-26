"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { formText } from "./form-text";
import { watchLeaving } from "./leave-guard";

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
    let timer = 0;
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setChanged(differs());
      }, PAUSE_MS);
    };
    // Hidden inputs (the editor, pickers, lists) change without an event.
    const observer = new MutationObserver(later);
    observer.observe(form, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["value"],
    });
    form.addEventListener("input", later);
    form.addEventListener("change", later);
    const release = watchLeaving(() => alsoRef.current || differs());
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      form.removeEventListener("input", later);
      form.removeEventListener("change", later);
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
