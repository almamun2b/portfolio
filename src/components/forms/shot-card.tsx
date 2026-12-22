"use client";

import { Images, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { ProjectShotDTO } from "@/lib/dto";
import { ImagePreview } from "./image-preview";

const DEVICES = ["desktop", "mobile", "detail"] as const;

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
  const label = `Screenshot ${String(number)}`;
  return (
    <li className="flex min-w-0 flex-col gap-2.5 rounded-3xl border border-border-strong bg-card p-3">
      <ImagePreview
        src={shot.src}
        label={label.toLowerCase()}
        className="aspect-[16/10]"
        onOpen={onOpen}
      />
      <Textarea
        rows={2}
        className="min-h-18"
        aria-label={`${label} description`}
        placeholder="Describe what the screenshot shows"
        value={shot.alt}
        maxLength={240}
        onChange={(event) => {
          onChange({ alt: event.target.value });
        }}
      />
      <div className="flex items-center gap-2">
        <Select
          aria-label={`${label} device`}
          className="min-w-28 flex-1"
          value={shot.device}
          onChange={(event) => {
            const device = DEVICES.find((d) => d === event.target.value);
            if (device) onChange({ device });
          }}
        >
          {DEVICES.map((device) => (
            <option key={device} value={device}>
              {device}
            </option>
          ))}
        </Select>
        <Button
          variant="outline"
          aria-label={`Change ${label.toLowerCase()}`}
          onClick={onReplace}
        >
          <Images aria-hidden="true" />{" "}
          <span className="max-sm:sr-only">Change</span>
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
