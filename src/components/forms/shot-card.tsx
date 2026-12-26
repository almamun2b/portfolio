"use client";

import { ALT_LABEL } from "@/lib/alt-text";
import { Images, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Field, fieldIds, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { ProjectShotDTO } from "@/lib/dto";
import { useId } from "react";
import { ImagePreview } from "./image-preview";

/** How the case study frames the picture; the text says what each choice does. */
const DEVICES = [
  {
    value: "desktop",
    label: "Desktop (wide screen)",
    does: "Shown in a wide frame. The first one is also the project's cover.",
  },
  {
    value: "mobile",
    label: "Mobile (phone screen)",
    does: "A tall phone screen, shown whole with space around it.",
  },
  {
    value: "detail",
    label: "Detail (close-up)",
    does: "A part of a screen, shown whole on a light background.",
  },
] as const;

/** One screenshot in the frame the case study shows it in, with its words. */
export function ShotCard({
  shot,
  number,
  onChange,
  onReplace,
  onRemove,
  onOpen,
}: {
  shot: ProjectShotDTO;
  number: number;
  onChange: (change: Partial<ProjectShotDTO>) => void;
  onReplace: () => void;
  onRemove: () => void;
  onOpen: () => void;
}) {
  const id = useId();
  const label = `Screenshot ${String(number)}`;
  const does = DEVICES.find((d) => d.value === shot.device)?.does;
  // The number tells the cards apart for a screen reader; on screen the picture does.
  const which = <span className="sr-only"> of {label.toLowerCase()}</span>;
  return (
    <li className="flex min-w-0 flex-col gap-2.5 rounded-3xl border border-border-strong bg-card p-3">
      <ImagePreview
        src={shot.src}
        label={label.toLowerCase()}
        className="aspect-[16/10]"
        onOpen={onOpen}
      />
      <Field
        required
        id={`${id}-alt`}
        label={
          <>
            {ALT_LABEL}
            {which}
          </>
        }
      >
        <Textarea
          id={`${id}-alt`}
          rows={2}
          className="min-h-18"
          placeholder="What does the picture show?"
          value={shot.alt}
          maxLength={240}
          onChange={(event) => {
            onChange({ alt: event.target.value });
          }}
        />
      </Field>
      <Field
        id={`${id}-device`}
        label={<>Kind of picture{which}</>}
        hint={does}
      >
        <Select
          {...fieldIds(`${id}-device`, { hint: does })}
          value={shot.device}
          onChange={(event) => {
            const device = DEVICES.find((d) => d.value === event.target.value);
            if (device) onChange({ device: device.value });
          }}
        >
          {DEVICES.map((device) => (
            <option key={device.value} value={device.value}>
              {device.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="mt-auto flex items-center justify-end gap-2">
        <Button
          variant="outline"
          aria-label={`Change ${label.toLowerCase()}`}
          onClick={onReplace}
        >
          <Images aria-hidden="true" /> Change
        </Button>
        <IconButton
          variant="ghost"
          label={`Remove ${label.toLowerCase()}`}
          onClick={onRemove}
        >
          <Trash2 aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  );
}
