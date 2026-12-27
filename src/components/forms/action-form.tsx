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
import type { ActionResult, FieldErrors } from "@/lib/action-result";
import type { LoadSchema } from "./browser-schema";
import { fieldOf, fieldsWith, focusField } from "./field-target";
import { FormStateProvider } from "./form-state";
import { FormAlert } from "./submit-button";
import { useBeforeSend } from "./use-before-send";
import { useReady } from "./use-ready";
import { useUnsaved, type UnsavedOptions } from "./use-unsaved";
import { useValidation } from "./use-validation";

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
 *  - `schema` checks the fields in the browser first, with the Zod schema the
 *    action uses (use-validation.ts); it loads once the form is touched;
 *  - a field can add a step between that check and sending: the editor uploads
 *    its pasted pictures there (use-before-send.ts);
 *  - field errors, from there or from the server's own check, reach the fields
 *    through context (`aria-invalid` / `aria-describedby`); focus moves to the
 *    first invalid field;
 *  - other failures show as an alert (with the reference id for support), and so
 *    does a field error that no field on the page shows (a hidden input);
 *  - `guard` asks before unsaved changes are left behind, and keeps the save
 *    button off until the form can be saved;
 *  - success toasts, optionally resets the form, and calls `onSuccess`.
 *
 * The server's check is the one that counts; the browser's only answers sooner.
 * The form is `noValidate`: browser bubbles differ per browser and say less than
 * our messages, so the schema's inline errors are the one consistent voice
 * (`required` / `type=email` stay for semantics and mobile keyboards).
 */
export function ActionForm<T = undefined>({
  action,
  schema,
  successMessage,
  onSuccess,
  resetOnSuccess = false,
  guard,
  children,
  ...form
}: {
  action: FormAction<T>;
  /** Loads the schema of the action. Declare it outside the component, so it stays the same function. */
  schema: LoadSchema;
  successMessage?: string;
  onSuccess?: (data: T) => void;
  resetOnSuccess?: boolean;
  /** Ask before leaving with unsaved changes, and tell the <SaveBar>. */
  guard?: UnsavedOptions;
} & Omit<ComponentProps<"form">, "action" | "onSubmit" | "ref">) {
  // `sent` is the answer to a submit by script. `state` belongs to
  // `formAction`, which sends the form while the page has no script yet.
  const [state, formAction, posting] = useActionState(action, null);
  const [sent, setSent] = useState<ActionResult<T> | null>(null);
  const [sending, startSending] = useTransition();
  const result = sent ?? state;
  const pending = sending || posting;
  const failure = result && !result.ok ? result : null;
  const ref = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const { unsaved, read, markSaved } = useUnsaved(ref, guard);
  const steps = useBeforeSend();
  const { errors, check, show, remember } = useValidation(
    ref,
    schema,
    result,
    failure?.fieldErrors ?? {},
  );
  const problems = useReady(ref, check, guard !== undefined);
  /** The last check in the browser that stopped a submit. */
  const [stopped, setStopped] = useState<{ errors: FieldErrors } | null>(null);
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
    let data = new FormData(form);
    let text = read();
    startSending(async () => {
      const found = await check(data);
      if (found && Object.keys(found).length > 0) {
        show(found);
        setStopped({ errors: found });
        return;
      }
      setStopped(null);
      if (steps.any()) {
        const problem = await steps.run();
        if (problem) {
          setSent({ ok: false, error: problem });
          return;
        }
        data = new FormData(form);
        text = read();
      }
      remember(data);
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

  const showFailure = useEffectEvent((fieldErrors: FieldErrors) => {
    const shown = (ref.current?.textContent ?? "").replace(
      alertRef.current?.textContent ?? "",
      "",
    );
    setUnseen(
      Object.values(fieldErrors)
        .flatMap((messages) => messages.slice(0, 1))
        .filter((message) => !shown.includes(message)),
    );
    const form = ref.current;
    const [first] = form ? fieldsWith(form, fieldErrors) : [];
    // The button is often far below the alert, so bring the alert into view.
    if (!form || first === undefined || !focusField(form, first))
      alertRef.current?.scrollIntoView({ block: "center" });
  });
  const goTo = async (name: string) => {
    const form = ref.current;
    if (!form) return;
    const found = Object.entries((await check(new FormData(form))) ?? {});
    show({
      ...errors,
      ...Object.fromEntries(found.filter(([key]) => fieldOf(key) === name)),
    });
    focusField(form, name);
  };
  const succeedLate = useEffectEvent(succeed);

  // Next keeps a page you leave in memory and runs its effects again when you
  // come back, with the last result still there. Each result counts once.
  const handled = useRef<ActionResult<T> | null>(null);
  useEffect(() => {
    if (!result || handled.current === result) return;
    handled.current = result;
    if (!result.ok) showFailure(result.fieldErrors ?? {});
    else if (result === state) succeedLate(result.data);
  }, [result, state]);
  useEffect(() => {
    if (stopped) showFailure(stopped.errors);
  }, [stopped]);

  const alerts = stopped
    ? unseen
    : failure
      ? failure.fieldErrors
        ? unseen
        : [failure.error]
      : [];

  return (
    <FormStateProvider
      value={{
        errors,
        pending,
        unsaved,
        problems,
        goTo: (name) => void goTo(name),
        beforeSend: steps.add,
      }}
    >
      <form
        noValidate
        {...form}
        ref={ref}
        action={formAction}
        onSubmit={(event) => {
          event.preventDefault();
          submit(event.currentTarget);
        }}
      >
        <div ref={alertRef} className="empty:hidden">
          <FormAlert messages={alerts} />
        </div>
        {children}
      </form>
    </FormStateProvider>
  );
}
