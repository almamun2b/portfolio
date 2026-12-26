"use client";

import { Pencil } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import type { ChosenMedia } from "./chosen";

/** The window's fixed last row: what is chosen, and the button that uses it. */
export function ChosenBar({
  chosen,
  noun,
  image,
  onDescribe,
  onUse,
}: {
  chosen: ChosenMedia | null;
  noun: string;
  image: boolean;
  onDescribe: (media: ChosenMedia) => void;
  onUse: (media: ChosenMedia) => void;
}) {
  return (
    <div className="-mx-5 -mb-6 flex shrink-0 flex-col justify-between gap-3 rounded-b-3xl border-t border-border-strong px-5 py-4 sm:-mx-6 sm:flex-row sm:items-center sm:px-6">
      {chosen ? (
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- may be any address, before it is saved
            <img
              src={chosen.url}
              alt=""
              className="size-11 shrink-0 rounded-xl border border-border-strong bg-muted object-cover"
            />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{chosen.name}</p>
            {image ? (
              <p className="truncate text-xs text-muted-foreground">
                {chosen.alt ?? "No alt text (description) yet"}
              </p>
            ) : null}
          </div>
          {image ? (
            <IconButton
              size="icon-sm"
              variant="ghost"
              label="Edit the alt text (description) of the chosen image"
              onClick={() => {
                onDescribe(chosen);
              }}
            >
              <Pencil aria-hidden="true" />
            </IconButton>
          ) : null}
        </div>
      ) : (
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          Choose {image ? "an image" : `one ${noun}`}, or double-click it to use
          it straight away.
        </p>
      )}
      <Button
        disabled={!chosen}
        onClick={() => {
          if (chosen) onUse(chosen);
        }}
      >
        Use this {noun}
      </Button>
    </div>
  );
}
