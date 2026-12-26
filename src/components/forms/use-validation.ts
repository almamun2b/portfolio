"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { FieldErrors } from "@/lib/action-result";
import { toFieldErrors, toObject } from "@/lib/form-data";
import type { LoadSchema } from "./browser-schema";

const PAUSE_MS = 150;

const fieldOf = (key: string) => key.split(".")[0] ?? key;

/** What a field holds, to tell whether it changed since it was sent. */
const valueOf = (data: FormData, field: string) =>
  data
    .getAll(field)
    .map((value) => (typeof value === "string" ? value : value.name))
    .join("\n");

/** Runs `then` once no button or finger is down: a message that moves the page mid-click would make the click miss. */
function afterPress(isDown: boolean, then: () => void) {
  if (!isDown) {
    then();
    return;
  }
  const done = () => {
    window.removeEventListener("pointerup", done);
    window.removeEventListener("pointercancel", done);
    // After the click that belongs to it.
    setTimeout(then);
  };
  window.addEventListener("pointerup", done);
  window.addEventListener("pointercancel", done);
}

/**
 * Checks a form in the browser with the schema its Server Action uses: a field
 * when it is left after typing, everything on submit. A message goes as soon
 * as its field is right; one only the server can give ("already in use") goes
 * once its field changes. The server checks again whatever happens here.
 *
 * `answer` is the last answer of the server, and `failed` its field errors.
 */
export function useValidation(
  ref: RefObject<HTMLFormElement | null>,
  load: LoadSchema,
  answer: unknown,
  failed: FieldErrors,
) {
  // Belongs to one answer: the next one takes its place.
  const [own, setOwn] = useState<{ to: unknown; errors: FieldErrors } | null>(
    null,
  );
  const errors = own && own.to === answer ? own.errors : failed;
  const sent = useRef<FormData | null>(null);
  const typed = useRef(new Set<string>());
  const round = useRef(0);

  /** Every field error of the form; null when the schema could not be loaded. */
  const check = useCallback(
    async (data: FormData): Promise<FieldErrors | null> => {
      try {
        await import("./browser-schema");
        const parsed = (await load()).safeParse(toObject(data));
        return parsed.success ? {} : toFieldErrors(parsed.error);
      } catch {
        return null;
      }
    },
    [load],
  );

  const show = (found: FieldErrors) => {
    round.current += 1;
    setOwn({ to: answer, errors: found });
  };

  /** Brings the messages up to date, and adds those of `left`, the field that was left. */
  const refresh = useEffectEvent(async (left?: string) => {
    const form = ref.current;
    if (!form) return;
    const mine = (round.current += 1);
    const data = new FormData(form);
    const found = await check(data);
    // Something newer is on screen, or the form is gone.
    if (!found || mine !== round.current) return;
    const next: FieldErrors = {};
    for (const [key, messages] of Object.entries(found))
      if (key in errors || fieldOf(key) === left) next[key] = messages;
    for (const [key, messages] of Object.entries(errors)) {
      const before = sent.current;
      const field = fieldOf(key);
      if (
        !(key in next) &&
        key in failed &&
        before &&
        valueOf(before, field) === valueOf(data, field)
      )
        next[key] = messages;
    }
    if (JSON.stringify(next) !== JSON.stringify(errors)) show(next);
  });

  const hasErrors = Object.keys(errors).length > 0;
  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    let down = false;
    const press = () => (down = true);
    const release = () => (down = false);
    const warm = () => {
      void check(new FormData(form));
    };
    const type = ({ target }: Event) => {
      const name = (target as { name?: string }).name;
      if (name) typed.current.add(name);
    };
    const leave = ({ target }: FocusEvent) => {
      const name = (target as { name?: string }).name;
      if (!name || !typed.current.has(name)) return;
      afterPress(down, () => void refresh(name));
    };
    form.addEventListener("focusin", warm, { once: true });
    form.addEventListener("input", type);
    form.addEventListener("focusout", leave);
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    return () => {
      form.removeEventListener("focusin", warm);
      form.removeEventListener("input", type);
      form.removeEventListener("focusout", leave);
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
    };
  }, [check, load, ref]);

  // Only while there is a message that could go.
  useEffect(() => {
    const form = ref.current;
    if (!form || !hasErrors) return;
    let timer = 0;
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), PAUSE_MS);
    };
    // Hidden inputs (the editor, pickers, lists) change without an event.
    const observer = new MutationObserver(later);
    observer.observe(form, {
      subtree: true,
      attributes: true,
      attributeFilter: ["value"],
    });
    form.addEventListener("input", later);
    form.addEventListener("change", later);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      form.removeEventListener("input", later);
      form.removeEventListener("change", later);
    };
  }, [hasErrors, load, ref]);

  return {
    errors,
    check,
    show,
    /** Remembers what goes to the server, for the messages that come back. */
    remember: (data: FormData) => {
      sent.current = data;
    },
  };
}
