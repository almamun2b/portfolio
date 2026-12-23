"use client";

import type { Editor } from "@tiptap/core";
import { ChevronDown, Search } from "lucide-react";
import { useId, useState } from "react";

import { Listbox, optionId } from "@/components/ui/_internal/listbox";
import { useListbox } from "@/components/ui/_internal/use-listbox";
import {
  filterOptions,
  type Option,
} from "@/components/ui/_internal/use-selection";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  usePopoverContext,
} from "@/components/ui/popover";
import { fontOf } from "@/lib/rich-text/fonts";

import type { EditorFlags } from "./use-editor-flags";
import { useFonts } from "./use-fonts";

const DEFAULT = "";

/** Sets the font on the selected text (or on what is typed next); "" takes it off again. */
export function applyFont(editor: Editor, stack: string) {
  const chain = editor.chain().focus();
  if (stack === DEFAULT) chain.unsetFontFamily().run();
  else chain.setFontFamily(stack).run();
}

/** The font at the cursor, and a searchable list of the fonts there are. */
export function FontFamilyControl({
  editor,
  flags,
}: {
  editor: Editor;
  flags: EditorFlags;
}) {
  const fonts = useFonts();
  const current = fontOf(flags.fontFamily);
  return (
    <Popover
      onOpenChange={(open) => {
        if (open) void fonts.load();
      }}
    >
      <PopoverTrigger>
        <button
          type="button"
          aria-label={`Font: ${current?.name ?? "default"}`}
          title="Font"
          className="flex h-8 w-32 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/70 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span
            className="min-w-0 flex-1 truncate data-[empty=true]:text-muted-foreground"
            data-empty={!current}
            style={current ? { fontFamily: current.stack } : undefined}
          >
            {current?.name ?? "Font"}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent aria-label="Font" className="w-64">
        <FontList
          editor={editor}
          value={current?.stack ?? null}
          fonts={fonts}
        />
      </PopoverContent>
    </Popover>
  );
}

function FontList({
  editor,
  value,
  fonts,
}: {
  editor: Editor;
  value: string | null;
  fonts: ReturnType<typeof useFonts>;
}) {
  const listId = useId();
  const { setOpen } = usePopoverContext();
  const [query, setQuery] = useState("");

  const options: Option[] = [
    { value: DEFAULT, label: "Default" },
    ...fonts.site.map(({ name, stack }) => ({
      value: stack,
      label: name,
      font: stack,
      group: "This site",
    })),
    ...fonts.device.map(({ name, stack }) => ({
      value: stack,
      label: name,
      font: stack,
      group: "On this device",
    })),
  ];
  const rows = filterOptions(options, query);
  const pick = (row: Option) => {
    setOpen(false);
    // After the panel has handed focus back to its button, so the editor gets it.
    requestAnimationFrame(() => {
      applyFont(editor, row.value);
    });
  };
  const { active, setActive, onKeyDown } = useListbox({
    rows,
    open: true,
    typeahead: false,
    onOpen: () => undefined,
    onPick: pick,
  });

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <Search
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
        <input
          type="text"
          role="combobox"
          data-autofocus=""
          autoComplete="off"
          spellCheck={false}
          aria-label="Search fonts"
          aria-autocomplete="list"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={
            active >= 0 ? optionId(listId, active) : undefined
          }
          placeholder="Search fonts"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="h-6 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <Listbox
        id={listId}
        label="Fonts"
        rows={rows}
        values={value === null ? [] : [value]}
        active={active}
        multiple={false}
        empty="No font matches"
        onActive={setActive}
        onPick={pick}
      />
      <div className="flex flex-col gap-2 border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
        {fonts.all === "ask" || fonts.all === "loading" ? (
          <Button
            size="xs"
            variant="outline"
            loading={fonts.all === "loading"}
            onClick={() => void fonts.showAll()}
          >
            Show every font on this computer
          </Button>
        ) : null}
        <p role="status">
          {fonts.all === "denied"
            ? "The browser didn't share the full list. Allow fonts in the site settings to see it."
            : fonts.all === "unsupported"
              ? "This browser can only show the common fonts it has."
              : "A visitor without the font sees the site's own instead."}
        </p>
      </div>
    </>
  );
}
