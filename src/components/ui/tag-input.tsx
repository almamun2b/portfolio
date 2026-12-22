"use client";

import { cn } from "cn";
import { useId, useRef, useState } from "react";
import { Chip } from "./_internal/chip";
import { FormValue } from "./_internal/form-value";
import { controlGroup, GROUP_SIZE, type ControlProps } from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";
import { addTags } from "@/lib/tags";

/**
 * Free-text tags. Enter or a comma adds one, pasting a list adds each, and
 * Backspace in the empty field removes the last. Repeats are ignored (whatever
 * the letter case) and said so. Submits one input per tag under `name`.
 */
export function TagInput({
  label,
  value,
  defaultValue = [],
  onValueChange,
  max,
  maxLength = 40,
  placeholder = "Type and press Enter",
  id,
  name,
  disabled,
  size = "md",
  className,
  ...aria
}: ControlProps & {
  label: string;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (tags: string[]) => void;
  max?: number;
  maxLength?: number;
  placeholder?: string;
}) {
  const [tags, setTags] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const messageId = useId();

  const add = (raw: string) => {
    const result = addTags(tags, raw, { max, maxLength });
    if (result.tags.length !== tags.length) setTags(result.tags);
    setMessage(result.message);
    setText("");
  };

  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <div
        data-invalid={aria["aria-invalid"] ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        onClick={() => {
          input.current?.focus();
        }}
        className={cn(
          controlGroup,
          GROUP_SIZE[size],
          "cursor-text flex-wrap gap-1.5 py-1.5",
        )}
      >
        {tags.map((tag) => (
          <Chip
            key={tag}
            label={tag}
            disabled={disabled}
            onRemove={() => {
              setTags(tags.filter((t) => t !== tag));
              setMessage(`Removed ${tag}.`);
              input.current?.focus();
            }}
          >
            {tag}
          </Chip>
        ))}
        <input
          ref={input}
          id={id}
          type="text"
          value={text}
          disabled={disabled}
          autoComplete="off"
          enterKeyHint="done"
          aria-label={id ? undefined : label}
          aria-invalid={aria["aria-invalid"]}
          aria-describedby={cn(aria["aria-describedby"], messageId)}
          placeholder={tags.length ? undefined : placeholder}
          onChange={(event) => {
            const next = event.target.value;
            // Phones often send the comma as text, not as a key press.
            if (next.includes(",")) add(next);
            else setText(next);
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (!/[,\n;]/.test(pasted)) return;
            event.preventDefault();
            add(`${text}${pasted}`);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && text.trim()) {
              event.preventDefault();
              add(text);
            } else if (event.key === "Backspace" && !text && tags.length) {
              setTags(tags.slice(0, -1));
              setMessage(`Removed ${tags.at(-1) ?? ""}.`);
            }
          }}
          onBlur={() => {
            if (text.trim()) add(text);
          }}
          className="h-6 min-w-24 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed"
        />
      </div>
      <p
        id={messageId}
        role="status"
        className={cn("text-xs text-muted-foreground", !message && "sr-only")}
      >
        {message}
      </p>
      <FormValue
        name={name}
        values={tags}
        disabled={disabled}
        onReset={() => {
          setTags(defaultValue);
        }}
      />
    </div>
  );
}
