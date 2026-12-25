"use client";

import { cn } from "cn";
import { Pipette } from "lucide-react";
import { useState, useSyncExternalStore, type PointerEvent } from "react";
import {
  formatColor,
  hsvToRgb,
  parseColor,
  toHex,
  type ColorFormat,
  type Hsva,
} from "@/lib/color/convert";
import { FormValue } from "./_internal/form-value";
import { controlVariants, type ControlProps } from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";
import { IconButton } from "./button";
import { Input } from "./field";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Select } from "./select";
import { Tooltip } from "./tooltip";

type EyeDropperApi = new () => { open: () => Promise<{ sRGBHex: string }> };
const eyeDropper = () =>
  (window as unknown as { EyeDropper?: EyeDropperApi }).EyeDropper;

const BLACK: Hsva = { h: 0, s: 0, v: 0, a: 1 };
// Shown behind see-through colours, drawn from the theme's own tokens.
const CHECKER =
  "repeating-conic-gradient(var(--border-strong) 0% 25%, transparent 0% 50%) 0 0 / 10px 10px";

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Saturation left to right, brightness bottom to top. Arrow keys move it by 1%, 10% with Shift. */
function Area({
  color,
  onChange,
}: {
  color: Hsva;
  onChange: (color: Hsva) => void;
}) {
  const at = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onChange({
      ...color,
      s: clamp((event.clientX - rect.left) / rect.width),
      v: clamp(1 - (event.clientY - rect.top) / rect.height),
    });
  };
  const s = Math.round(color.s * 100);
  const v = Math.round(color.v * 100);
  return (
    <div
      role="slider"
      tabIndex={0}
      data-autofocus=""
      aria-label="Saturation and brightness"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={s}
      aria-valuetext={`Saturation ${String(s)}%, brightness ${String(v)}%`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        at(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) at(event);
      }}
      onKeyDown={(event) => {
        const by = event.shiftKey ? 0.1 : 0.01;
        const move = {
          ArrowRight: { s: by, v: 0 },
          ArrowLeft: { s: -by, v: 0 },
          ArrowUp: { s: 0, v: by },
          ArrowDown: { s: 0, v: -by },
        }[event.key];
        if (!move) return;
        event.preventDefault();
        onChange({
          ...color,
          s: clamp(color.s + move.s),
          v: clamp(color.v + move.v),
        });
      }}
      className="relative h-40 w-full cursor-crosshair touch-none rounded-2xl border border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{
        background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${String(color.h)} 100% 50%))`,
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute size-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgb(0_0_0/0.6)]"
        style={{ left: `${String(s)}%`, bottom: `${String(v)}%` }}
      />
    </div>
  );
}

const barClass =
  "h-3.5 w-full cursor-pointer appearance-none rounded-full border border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:shadow-[0_0_0_1.5px_rgb(0_0_0/0.6)] [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1.5px_rgb(0_0_0/0.6)]";

function EyeDropperButton({ onPick }: { onPick: (hex: string) => void }) {
  // Only Chromium has it; the server and other browsers render nothing.
  const supported = useSyncExternalStore(
    () => () => undefined,
    () => eyeDropper() !== undefined,
    () => false,
  );
  if (!supported) return null;
  return (
    <IconButton
      label="Pick a colour from the screen"
      variant="outline"
      size="icon-sm"
      onClick={() => {
        const Api = eyeDropper();
        if (!Api) return;
        // Pressing Esc rejects, which simply means nothing was picked.
        new Api().open().then(
          (result) => {
            onPick(result.sRGBHex);
          },
          () => undefined,
        );
      }}
    >
      <Pipette aria-hidden="true" />
    </IconButton>
  );
}

/** The picker itself, for places that open it in a panel of their own. */
export function ColorPanel({
  value,
  alpha,
  swatches,
  onChange,
}: {
  value: string;
  alpha: boolean;
  swatches: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [format, setFormat] = useState<ColorFormat>("hex");
  const [draft, setDraft] = useState<string | null>(null);
  // Grey and black have no hue of their own, so the last one is remembered.
  const [color, setColor] = useState(() => parseColor(value) ?? BLACK);
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    if (value !== toHex(color)) setColor(parseColor(value) ?? BLACK);
  }

  const update = (next: Hsva) => {
    const opaque = alpha ? next : { ...next, a: 1 };
    setColor(opaque);
    setDraft(null);
    setSynced(toHex(opaque));
    onChange(toHex(opaque));
  };
  const typed = draft === null ? null : parseColor(draft);
  const { r, g, b } = hsvToRgb(color);
  return (
    <div className="flex flex-col gap-3.5">
      <Area color={color} onChange={update} />
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <input
            type="range"
            min={0}
            max={359}
            value={Math.round(color.h) % 360}
            aria-label="Hue"
            onChange={(event) => {
              update({ ...color, h: Number(event.target.value) });
            }}
            className={barClass}
            style={{
              background:
                "linear-gradient(to right, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))",
            }}
          />
          {alpha ? (
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(color.a * 100)}
              aria-label="Opacity"
              aria-valuetext={`${String(Math.round(color.a * 100))}%`}
              onChange={(event) => {
                update({ ...color, a: Number(event.target.value) / 100 });
              }}
              className={barClass}
              style={{
                background: `linear-gradient(to right, transparent, rgb(${String(r)} ${String(g)} ${String(b)})), ${CHECKER}`,
              }}
            />
          ) : null}
        </div>
        <EyeDropperButton
          onPick={(hex) => {
            update({ ...(parseColor(hex) ?? BLACK), a: color.a });
          }}
        />
      </div>
      <div className="flex gap-2">
        <div className="w-24 shrink-0">
          <Select
            size="sm"
            aria-label="Colour format"
            value={format}
            onChange={(event) => {
              setFormat(event.target.value as ColorFormat);
              setDraft(null);
            }}
          >
            <option value="hex">HEX</option>
            <option value="rgb">RGB</option>
            <option value="hsl">HSL</option>
          </Select>
        </div>
        <Input
          size="sm"
          aria-label="Colour value"
          aria-invalid={draft !== null && !typed ? true : undefined}
          spellCheck={false}
          className="font-mono"
          value={draft ?? formatColor(color, format)}
          onChange={(event) => {
            const text = event.target.value;
            const next = parseColor(text);
            if (next) update(next);
            setDraft(text);
          }}
          onBlur={() => {
            setDraft(null);
          }}
        />
      </div>
      {swatches.length ? (
        <div
          role="group"
          aria-label="Swatches"
          className="flex flex-wrap gap-2"
        >
          {swatches.map((swatch) => {
            const active = parseColor(swatch.value);
            const selected = active !== null && toHex(active) === toHex(color);
            return (
              <Tooltip
                key={swatch.value}
                id={`swatch-${swatch.value.replace(/\W/g, "")}`}
                content={swatch.label}
                describe={false}
              >
                <button
                  type="button"
                  aria-label={swatch.label}
                  aria-pressed={selected}
                  onClick={() => {
                    if (active) update(active);
                  }}
                  className="size-7 cursor-pointer rounded-full border border-border-strong transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-popover"
                  style={{ background: swatch.value }}
                />
              </Tooltip>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Colour picker: area, hue and opacity sliders, HEX/RGB/HSL text, swatches,
 * and the screen eyedropper where the browser has one. The value is always
 * hex (`#rrggbb`, or `#rrggbbaa` with `alpha`). The native one is <NativeColor>.
 */
export function ColorPicker({
  label,
  value: controlled,
  defaultValue = "#000000",
  onValueChange,
  alpha = false,
  swatches = [],
  id,
  name,
  disabled,
  size = "md",
  className,
  ...aria
}: ControlProps & {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (hex: string) => void;
  alpha?: boolean;
  swatches?: { value: string; label: string }[];
}) {
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue,
    onChange: onValueChange,
  });
  return (
    <div className={cn("w-full", className)}>
      <Popover align="start">
        <PopoverTrigger className="w-full">
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-label={`${label}: ${value}`}
            {...aria}
            className={cn(
              controlVariants({ size }),
              "flex cursor-pointer items-center gap-2.5 text-left font-mono",
            )}
          >
            <span
              aria-hidden="true"
              className="size-5 shrink-0 rounded-md border border-border-strong"
              style={{
                background: `linear-gradient(${value}, ${value}), ${CHECKER}`,
              }}
            />
            {value}
          </button>
        </PopoverTrigger>
        <PopoverContent aria-label={label} className="w-72 p-4">
          <ColorPanel
            value={value}
            alpha={alpha}
            swatches={swatches}
            onChange={setValue}
          />
        </PopoverContent>
      </Popover>
      <FormValue
        name={name}
        values={[value]}
        disabled={disabled}
        onReset={() => {
          setValue(defaultValue);
        }}
      />
    </div>
  );
}
