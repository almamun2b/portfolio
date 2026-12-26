"use client";

import type { Editor } from "@tiptap/core";
import { ExternalLink, Unlink } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldIds, Input } from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";

import { applyLink, linkAtCursor, removeLink, toHref } from "./link";

/** Address, words, title and window of the link at the cursor, or of a new one over the selected words. */
export function LinkDialog({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const id = useId();
  const [start] = useState(() => linkAtCursor(editor));
  const [values, setValues] = useState(start);
  const [error, setError] = useState<string>();
  const isNew = !start.href;
  const set =
    (name: "href" | "text" | "title") =>
    (event: { target: { value: string } }) => {
      setValues((now) => ({ ...now, [name]: event.target.value }));
      setError(undefined);
    };
  const finish = (work: () => void) => {
    onClose();
    // After the window has handed focus back, so the editor gets it.
    requestAnimationFrame(work);
  };
  const submit = () => {
    const href = toHref(values.href.trim());
    if (!href) {
      setError(
        values.href.trim()
          ? "That is not a web, mail, phone or site address."
          : "Enter an address.",
      );
      document.getElementById(`${id}-href`)?.focus();
      return;
    }
    finish(() => {
      applyLink(editor, { ...values, href }, start);
    });
  };
  const safe = toHref(values.href.trim());

  return (
    <Dialog
      open
      onOpenChange={onClose}
      title={isNew ? "Add a link" : "Change the link"}
      size="sm"
    >
      {/* Not a <form>: one is already around the editor, and Enter must not send it. */}
      <div
        className="flex flex-col gap-4"
        onKeyDown={(event) => {
          if (
            event.key !== "Enter" ||
            !(event.target instanceof HTMLInputElement)
          )
            return;
          event.preventDefault();
          submit();
        }}
      >
        <Field
          id={`${id}-href`}
          label="Address"
          hint="A web page, /contact, #heading, mailto: or tel:"
          error={error}
        >
          <Input
            {...fieldIds(`${id}-href`, { hint: true, error })}
            size="sm"
            data-autofocus=""
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com"
            value={values.href}
            onChange={set("href")}
          />
        </Field>
        {start.fixedText ? null : (
          <Field id={`${id}-text`} label="Text to display">
            <Input
              {...fieldIds(`${id}-text`, {})}
              size="sm"
              autoComplete="off"
              placeholder="The address, if left empty"
              value={values.text}
              onChange={set("text")}
            />
          </Field>
        )}
        <Field
          id={`${id}-title`}
          label="Title (optional)"
          hint="Shown when the mouse rests on the link."
        >
          <Input
            {...fieldIds(`${id}-title`, { hint: true })}
            size="sm"
            autoComplete="off"
            value={values.title}
            onChange={set("title")}
          />
        </Field>
        <RadioGroup
          label="Open in"
          size="sm"
          orientation="horizontal"
          options={[
            { value: "same", label: "Current window" },
            { value: "new", label: "New window" },
          ]}
          value={values.newWindow ? "new" : "same"}
          onValueChange={(value) => {
            setValues((now) => ({ ...now, newWindow: value === "new" }));
          }}
        />
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {isNew ? null : (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="text-error"
                onClick={() => {
                  finish(() => {
                    removeLink(editor);
                  });
                }}
              >
                <Unlink aria-hidden="true" /> Remove
              </Button>
              {safe ? (
                <a
                  href={safe}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mr-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <ExternalLink aria-hidden="true" className="size-4" /> Open
                </a>
              ) : null}
            </>
          )}
          <Button size="sm" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={submit}>
            {isNew ? "Add link" : "Save"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
