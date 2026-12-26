"use client";

import { cn } from "cn";
import { Pencil, Trash2 } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { EditMediaDialog } from "@/components/media/edit-media-dialog";
import { MediaThumb } from "@/components/media/media-thumb";
import { IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectRow } from "@/components/ui/table-selection";
import type { MediaDTO } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import { deleteMediaAction } from "@/server/modules/media/media.actions";

/** A button that stays readable on any picture: the usual hover colour is see-through. */
const ON_PICTURE =
  "size-8 rounded-xl border border-border-strong bg-card-solid hover:bg-card-solid";

/** "1200 × 800, 240 KB" */
function summary({ width, height, size }: MediaDTO): string {
  const pixels =
    width && height ? `${String(width)} × ${String(height)}, ` : "";
  return `${pixels}${formatBytes(size)}`;
}

/** The server refuses while a post or project still shows the file, and the window says which. */
function DeleteFile({ media }: { media: MediaDTO }) {
  const [confirming, setConfirming] = useState(false);
  const remove = useConfirmAction({
    run: () => deleteMediaAction(null, { id: media.id }),
    successMessage: "File deleted.",
    onDone: () => {
      setConfirming(false);
    },
  });
  return (
    <>
      <IconButton
        size="icon-sm"
        label={`Delete ${media.fileName}`}
        className={cn(ON_PICTURE, "text-error hover:border-error")}
        onClick={() => {
          setConfirming(true);
        }}
      >
        <Trash2 aria-hidden="true" />
      </IconButton>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) {
            remove.clearError();
            setConfirming(false);
          }
        }}
        title="Delete this file?"
        description={
          <>
            <strong className="text-foreground">{media.name}</strong> will be
            gone for good, and its link will stop working.
          </>
        }
        confirmLabel="Delete file"
        tone="danger"
        pending={remove.pending}
        error={remove.error}
        onConfirm={remove.confirm}
      />
    </>
  );
}

/** One file of the library: a press on it opens its page, and its buttons are always in sight. */
export function MediaCard({ media }: { media: MediaDTO }) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border-strong bg-card transition-colors hover:border-primary has-[[data-select-row]:checked]:border-primary has-[[data-select-row]:checked]:bg-primary/10">
      <Link
        href={`/admin/media/${media.id}` as Route}
        className="group flex flex-1 flex-col rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <MediaThumb media={media} />
        <span className="flex min-w-0 flex-col gap-0.5 px-3 py-2.5">
          <span className="text-sm font-medium group-hover:text-primary-strong max-lg:line-clamp-2 max-lg:wrap-anywhere lg:truncate">
            {media.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {summary(media)}
          </span>
        </span>
      </Link>
      {/* A label, so a press just beside the small box ticks it instead of opening the file. */}
      <label
        className="absolute top-2 left-2 grid size-8 cursor-pointer place-items-center"
        onMouseDown={(event) => {
          // Shift takes a range of cards; without this it would mark their text.
          if (event.shiftKey) event.preventDefault();
        }}
      >
        <SelectRow id={media.id} label={media.fileName} solid />
      </label>
      <div className="absolute top-2 right-2 flex gap-1.5">
        <IconButton
          size="icon-sm"
          label={`Edit ${media.fileName}`}
          className={cn(
            ON_PICTURE,
            "hover:border-primary hover:text-primary-strong",
          )}
          onClick={() => {
            setEditing(true);
          }}
        >
          <Pencil aria-hidden="true" />
        </IconButton>
        <DeleteFile media={media} />
      </div>
      {editing ? (
        <EditMediaDialog
          media={media}
          onClose={() => {
            setEditing(false);
          }}
        />
      ) : null}
    </li>
  );
}
