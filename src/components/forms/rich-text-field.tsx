"use client";

import { useId, useState, type ReactNode } from "react";
import { Label } from "@/components/ui/field";
import { RichTextEditorLazy } from "@/components/ui/rich-text/lazy";
import { useFormState } from "./form-state";

/**
 * The blog editor: full Tiptap suite from `src/components/ui/rich-text/`.
 * The HTML goes into a hidden input named `name` on every change; the server
 * sanitizes it again on save, so this editor is a convenience, not a trust
 * boundary.
 */
export function RichTextField({
  name,
  label,
  hint,
  defaultValue = "",
}: {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  defaultValue?: string;
  placeholder?: string;
}) {
  const id = useId();
  const error = useFormState().errors[name]?.[0];
  const [html, setHtml] = useState(defaultValue);

  return (
    <div className="flex flex-col gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        {label}
      </Label>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <RichTextEditorLazy
        value={defaultValue}
        onHtmlChange={setHtml}
        label={typeof label === "string" ? label : "Post content"}
        invalid={Boolean(error)}
      />
      <input type="hidden" name={name} value={html} />
      {error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
