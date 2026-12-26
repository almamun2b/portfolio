"use client";

import { Ban, Palette } from "lucide-react";
import { useState } from "react";

import { moveFocus } from "@/components/ui/_internal/move-focus";
import { Button } from "@/components/ui/button";
import { ColorPanel } from "@/components/ui/color-picker";
import { usePopoverContext } from "@/components/ui/popover";
import { themeBackgrounds } from "@/lib/brand-colors";
import {
  COLOR_NAMES,
  hardToRead,
  isCustomColor,
  themeColor,
  type ColorUse,
} from "@/lib/rich-text/colors";
import { cn } from "cn";

import { markStyle } from "./text-colors";

const NAMES = COLOR_NAMES.map((name) => ({
  name,
  label: `${name.charAt(0).toUpperCase()}${name.slice(1)}`,
}));

/** `style="…"` text as React wants it. */
const markSample = (color: string) => {
  const [, text] = /; color: (.+)$/.exec(markStyle(color)) ?? [];
  return { background: color, ...(text ? { color: text } : {}) };
};

const SWATCH =
  "grid size-8 cursor-pointer place-items-center rounded-lg border border-border-strong bg-card text-sm font-semibold transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-popover";

/**
 * The colours for text or behind it. The eight named ones change with the
 * theme, so they can always be read; "More colours" opens the site's picker.
 */
export function ColorChoices({
  use,
  value,
  onPick,
}: {
  use: ColorUse;
  /** The colour at the cursor; "" is the site's own highlight. */
  value: string | null;
  /** null takes the colour off. */
  onPick: (color: string | null) => void;
}) {
  const { setOpen } = usePopoverContext();
  const custom = isCustomColor(value);
  const [more, setMore] = useState(custom);
  const pick = (color: string | null) => {
    setOpen(false);
    // After the panel has handed focus back to its button, so the editor gets it.
    requestAnimationFrame(() => {
      onPick(color);
    });
  };
  return (
    <div className="flex w-64 max-w-full flex-col gap-3">
      <div
        role="group"
        aria-label={use === "ink" ? "Text colours" : "Highlight colours"}
        className="grid grid-cols-5 justify-items-center gap-2"
        onKeyDown={(event) => {
          moveFocus(event, "button");
        }}
      >
        {use === "mark" ? (
          <button
            type="button"
            data-autofocus=""
            aria-label="Site colour"
            title="Site colour"
            aria-pressed={value === ""}
            onClick={() => {
              pick("");
            }}
            className={cn(SWATCH, "bg-primary/24")}
          >
            <span aria-hidden="true">A</span>
          </button>
        ) : null}
        {NAMES.map(({ name, label }, i) => {
          const color = themeColor(use, name);
          return (
            <button
              key={name}
              type="button"
              data-autofocus={use === "ink" && i === 0 ? "" : undefined}
              aria-label={label}
              title={label}
              aria-pressed={value === color}
              onClick={() => {
                pick(color);
              }}
              className={SWATCH}
              style={use === "ink" ? { color } : { background: color }}
            >
              <span aria-hidden="true">A</span>
            </button>
          );
        })}
        <button
          type="button"
          aria-label={use === "ink" ? "Default colour" : "No highlight"}
          title={use === "ink" ? "Default colour" : "No highlight"}
          onClick={() => {
            pick(null);
          }}
          className={SWATCH}
        >
          <Ban aria-hidden="true" className="size-4 text-muted-foreground" />
        </button>
      </div>
      <button
        type="button"
        aria-expanded={more}
        onClick={() => {
          setMore(!more);
        }}
        className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Palette aria-hidden="true" className="size-4" />
        More colours
      </button>
      {more ? (
        <CustomColor
          use={use}
          start={
            custom && value ? value : use === "ink" ? "#d9363e" : "#ffe08a"
          }
          onPick={pick}
        />
      ) : null}
    </div>
  );
}

function CustomColor({
  use,
  start,
  onPick,
}: {
  use: ColorUse;
  start: string;
  onPick: (color: string) => void;
}) {
  const [color, setColor] = useState(start);
  // Behind text, black or white letters come with the colour, so those can always be read.
  const hard = use === "ink" ? hardToRead(color, themeBackgrounds) : [];
  return (
    <div
      className="flex flex-col gap-3 border-t border-border pt-3"
      onKeyDown={(event) => {
        // This lies inside the post's form, which Enter would send.
        if (
          event.key !== "Enter" ||
          !(event.target instanceof HTMLInputElement)
        )
          return;
        event.preventDefault();
        onPick(color);
      }}
    >
      <ColorPanel
        value={color}
        alpha={false}
        swatches={[]}
        onChange={setColor}
      />
      <p role="status" className={cn("text-xs", hard.length && "text-warning")}>
        {hard.length
          ? `Hard to read in the ${hard.join(" and ")} theme.`
          : "Readable in both themes."}
      </p>
      <div className="flex items-center justify-between gap-3">
        <span
          aria-hidden="true"
          className="rounded px-1.5 text-sm font-medium"
          style={use === "ink" ? { color } : markSample(color)}
        >
          Sample text
        </span>
        <Button
          size="xs"
          onClick={() => {
            onPick(color);
          }}
        >
          Use this colour
        </Button>
      </div>
    </div>
  );
}
