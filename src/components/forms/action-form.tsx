"use client";

import {
  useActionState,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
} from "react";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { FormStateProvider } from "./form-state";
import { FormAlert } from "./submit-button";
import { useUnsaved, type UnsavedOptions } from "./use-unsaved";

type FormAction<T> = (
  prevState: ActionResult<T> | null,
  formData: FormData,
) => Promise<ActionResult<T>>;

/**
 * A form bound to a Server Action (`useActionState`), the one pattern for
 * every admin form:
 *
 *  - works without JS: the <form> has `action={formAction}`;
 *  - with JS it submits in a transition and keeps what was typed, because
 *    React would otherwise reset the fields after every action; one submit at a
 *    time, and its answer counts even if the form is gone by then;
 *  - field errors come back from the server's Zod result and reach the fields
 *    through context (`aria-invalid` / `aria-describedby`); focus moves to the
 *    first invalid field;
 *  - other failures show as an alert (with the reference id for support), and so
 *    does a field error that no field on the page shows (a hidden input);
 *  - `guard` asks before unsaved changes are left behind;
 *  - success toasts, optionally resets the form, and calls `onSuccess`.
 *
 * Validation lives on the server only, so no Zod ships to the browser. The
 * form is `noValidate`: browser bubbles differ per browser and say less than
 * our messages, so the server's inline errors are the one consistent voice
 * (`required` / `type=email` stay for semantics and mobile keyboards).
 */
export function ActionForm<T = undefined>({
  action,
  successMessage,
  onSuccess,
  resetOnSuccess = false,
  guard,
  children,
  ref: outerRef,
  ...form
}: {
  action: FormAction<T>;
  successMessage?: string;
  onSuccess?: (data: T) => void;
  resetOnSuccess?: boolean;
  /** Ask before leaving with unsaved changes, and tell the <SaveBar>. */
  guard?: UnsavedOptions;
} & Omit<ComponentProps<"form">, "action" | "onSubmit">) {
  // `sent` is the answer to a submit by script. `state` belongs to
  // `formAction`, which sends the form while the page has no script yet.
  const [state, formAction, posting] = useActionState(action, null);
  const [sent, setSent] = useState<ActionResult<T> | null>(null);
  const [sending, startSending] = useTransition();
  const result = sent ?? state;
  const pending = sending || posting;
  const ref = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const { unsaved, read, markSaved } = useUnsaved(ref, guard);
  // Messages for fields that can't show them. Without this the form would
  // fail in silence.
  const [unseen, setUnseen] = useState<string[]>([]);

  const succeed = (data: T) => {
    if (successMessage) toast.success(successMessage);
    if (resetOnSuccess) ref.current?.reset();
    onSuccess?.(data);
  };

  const submit = (form: HTMLFormElement) => {
    if (sending) return;
    const data = new FormData(form);
    const text = read();
    startSending(async () => {
      const answer = await action(null, data);
      setSent(answer);
      // Here and not in an effect: a window that was closed while its form was
      // being saved still says so and refreshes what is behind it.
      if (answer.ok) {
        markSaved(text);
        succeed(answer.data);
      }
    });
  };

  const showFailure = useEffectEvent((failed: ActionResult<T>) => {
    const shown = (ref.current?.textContent ?? "").replace(
      alertRef.current?.textContent ?? "",
      "",
    );
    setUnseen(
      failed.ok
        ? []
        : Object.values(failed.fieldErrors ?? {})
            .flatMap((messages) => messages.slice(0, 1))
            .filter((message) => !shown.includes(message)),
    );
    if (failed.ok) return;
    const invalid = ref.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    // The button is often far below the alert, so bring the alert into view.
    if (invalid) invalid.focus();
    else alertRef.current?.scrollIntoView({ block: "center" });
  });
  const succeedLate = useEffectEvent(succeed);

  // Next keeps a page you leave in memory and runs its effects again when you
  // come back, with the last result still there. Each result counts once.
  const handled = useRef<ActionResult<T> | null>(null);
  useEffect(() => {
    if (!result || handled.current === result) return;
    handled.current = result;
    showFailure(result);
    if (result.ok && result === state) succeedLate(result.data);
  }, [result, state]);

  const failure = result && !result.ok ? result : null;
  const problems = failure
    ? failure.fieldErrors
      ? unseen
      : [failure.error]
    : [];

  return (
    <FormStateProvider
      value={{ errors: failure?.fieldErrors ?? {}, pending, unsaved }}
    >
      <form
        noValidate
        {...form}
        ref={(node) => {
          ref.current = node;
          if (typeof outerRef === "function") outerRef(node);
          else if (outerRef) outerRef.current = node;
        }}
        action={formAction}
        onSubmit={(event) => {
          event.preventDefault();
          submit(event.currentTarget);
        }}
      >
        <div ref={alertRef} className="empty:hidden">
          <FormAlert messages={problems} />
        </div>
        {children}
      </form>
    </FormStateProvider>
  );
}
