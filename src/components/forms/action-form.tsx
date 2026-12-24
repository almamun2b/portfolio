"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { FormStateProvider } from "./form-state";
import { FormAlert } from "./submit-button";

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
 *    React would otherwise reset the fields after every action;
 *  - field errors come back from the server's Zod result and reach the fields
 *    through context (`aria-invalid` / `aria-describedby`); focus moves to the
 *    first invalid field;
 *  - other failures show as an alert (with the reference id for support), and so
 *    does a field error that no field on the page shows (a hidden input);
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
  children,
  ref: outerRef,
  ...form
}: {
  action: FormAction<T>;
  successMessage?: string;
  onSuccess?: (data: T) => void;
  resetOnSuccess?: boolean;
} & Omit<ComponentProps<"form">, "action" | "onSubmit">) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  // Messages for fields that can't show them. Without this the form would
  // fail in silence.
  const [unseen, setUnseen] = useState<string[]>([]);

  const handleResult = useEffectEvent((result: ActionResult<T>) => {
    const shown = (ref.current?.textContent ?? "").replace(
      alertRef.current?.textContent ?? "",
      "",
    );
    const lost = result.ok
      ? []
      : Object.values(result.fieldErrors ?? {})
          .flatMap((messages) => messages.slice(0, 1))
          .filter((message) => !shown.includes(message));
    setUnseen(lost);
    if (result.ok) {
      if (successMessage) toast.success(successMessage);
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.(result.data);
      return;
    }
    const invalid = ref.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    // The button is often far below the alert, so bring the alert into view.
    if (invalid) invalid.focus();
    else alertRef.current?.scrollIntoView({ block: "center" });
  });

  // Next keeps a page you leave in memory and runs its effects again when you
  // come back, with the last result still in `state`. Each result counts once,
  // or an old save would show its message again.
  const handled = useRef<ActionResult<T> | null>(null);
  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    handleResult(state);
  }, [state]);

  const failure = state && !state.ok ? state : null;
  const problems = failure
    ? failure.fieldErrors
      ? unseen
      : [failure.error]
    : [];

  return (
    <FormStateProvider value={{ errors: failure?.fieldErrors ?? {}, pending }}>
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
          const data = new FormData(event.currentTarget);
          startTransition(() => {
            formAction(data);
          });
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
