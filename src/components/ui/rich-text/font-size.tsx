"use client";

import type { Editor } from "@tiptap/core";
import { ChevronDown } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "cn";
import { FONT_SIZE_MAX, FONT_SIZE_MIN } from "@/lib/rich-text/schema";

import type { EditorFlags } from "./use-editor-flags";

/** Body text is 16px in the editor and on the site; the size field starts from it. */
export const BASE_FONT_SIZE = 16;

export const FONT_SIZE_PRESETS = [
  8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48, 56, 64, 72,
  96,
] as const;

const clamp = (n: number) =>
  Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(n * 10) / 10));

/** Sets the size on the selection, or removes it (`null`) so the block's own size applies again. */
export function applyFontSize(
  editor: Editor,
  size: number | null,
  focus = true,
) {
  const chain = focus ? editor.chain().focus() : editor.chain();
  return size === null
    ? chain.unsetFontSize().run()
    : chain.setFontSize(`${clamp(size)}px`).run();
}

/** The size at the cursor: the one set on the text, else the size of the block it is in. */
export const currentFontSize = (flags: EditorFlags) =>
  flags.fontSize ?? flags.fontSizeAuto;

/**
 * A size field next to the block type: type a number and press Enter, step with the arrow keys, or pick a preset
 * from the list. "Default" takes the size off again. It always shows the size at the cursor.
 */
export function FontSizeControl({
  editor,
  flags,
}: {
  editor: Editor;
  flags: EditorFlags;
}) {
  const shown = currentFontSize(flags);
  const [draft, setDraft] = useState<string | null>(null);
  // The list opens under the whole field, not under its small arrow.
  const fieldRef = useRef<HTMLDivElement>(null);

  const commit = () => {
    if (draft === null) return;
    const n = Number.parseFloat(draft);
    setDraft(null);
    if (!draft.trim()) applyFontSize(editor, null);
    else if (!Number.isNaN(n)) applyFontSize(editor, n);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape") {
      setDraft(null);
      editor.commands.focus();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const next =
        (draft !== null ? Number.parseFloat(draft) : shown) ?? BASE_FONT_SIZE;
      const stepped = clamp(
        (Number.isNaN(next) ? BASE_FONT_SIZE : next) +
          (event.key === "ArrowUp" ? 1 : -1),
      );
      setDraft(null);
      applyFontSize(editor, stepped, false);
    }
  };

  return (
    <div
      ref={fieldRef}
      role="group"
      aria-label="Font size"
      className={cn(
        "flex h-8 w-[68px] shrink-0 items-center rounded-lg border border-input bg-card transition-[border-color,box-shadow] duration-150",
        "focus-within:border-primary focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_22%,transparent)] hover:border-primary/70",
      )}
    >
      <input
        inputMode="decimal"
        aria-label="Font size in pixels"
        title="Font size in pixels"
        placeholder={String(BASE_FONT_SIZE)}
        value={draft ?? (shown === null ? "" : String(shown))}
        onChange={(event) => {
          setDraft(event.target.value.replace(/[^\d.]/g, "").slice(0, 4));
        }}
        onFocus={(event) => {
          event.target.select();
        }}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className="h-full min-w-0 flex-1 bg-transparent pl-2 text-[13px] outline-none placeholder:text-muted-foreground"
      />
      <DropdownMenu anchorRef={fieldRef}>
        <DropdownMenuTrigger>
          <button
            type="button"
            aria-label="Choose a font size"
            title="Choose a font size"
            className="grid h-full w-6 shrink-0 place-items-center rounded-r-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ChevronDown aria-hidden="true" className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-h-72 w-32 overflow-y-auto">
          <PresetRows
            editor={editor}
            value={flags.fontSize}
            plain={flags.block === "paragraph"}
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** "Default" and the presets as menu rows; used by the size field and by the `+` menu on narrow bars. */
export function PresetRows({
  editor,
  value,
  plain,
}: {
  editor: Editor;
  value: number | null;
  /** In normal text "Default" is the base size, so say so; a heading's default is its own. */
  plain: boolean;
}) {
  const pick = (size: number | null) => () =>
    requestAnimationFrame(() => applyFontSize(editor, size));
  return (
    <>
      <DropdownMenuItem role="menuitem" onClick={pick(null)}>
        {plain ? `Default (${BASE_FONT_SIZE})` : "Default"}
      </DropdownMenuItem>
      {FONT_SIZE_PRESETS.map((size) => (
        <DropdownMenuItem
          key={size}
          role="menuitem"
          aria-current={value === size || undefined}
          className={cn(value === size && "font-semibold text-primary")}
          onClick={pick(size)}
        >
          {size}
        </DropdownMenuItem>
      ))}
    </>
  );
}
