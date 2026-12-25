"use client";

import { Pencil, Trash2 } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { EditMediaDialog } from "@/components/media/edit-media-dialog";
import { MediaThumb } from "@/components/media/media-thumb";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectRow } from "@/components/ui/table-selection";
import type { MediaDTO } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import { KIND_LABELS } from "@/lib/media/rules";
import { deleteMediaAction } from "@/server/modules/media/media.actions";

/** "Image, 1200 × 800, 240 KB" */
function summary(media: MediaDTO): string {
  const pixels =
    media.width && media.height
      ? `${String(media.width)} × ${String(media.height)}, `
      : "";
  return `${KIND_LABELS[media.kind]}, ${pixels}${formatBytes(media.size)}`;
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
        className="text-error"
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
        <span className="flex min-w-0 flex-col gap-0.5 px-3 pt-3">
          <span className="truncate text-sm font-medium group-hover:text-primary-strong">
            {media.name}
          </span>
          <span
            className="truncate text-xs text-muted-foreground"
            title={media.fileName}
          >
            {media.fileName}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {summary(media)}
          </span>
        </span>
      </Link>
      <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-xl border border-border-strong bg-card-solid">
        <SelectRow id={media.id} label={media.fileName} />
      </span>
      <div className="flex items-center justify-between gap-2 p-2 pt-1.5">
        <Button
          size="xs"
          variant="ghost"
          aria-label={`Edit ${media.fileName}`}
          onClick={() => {
            setEditing(true);
          }}
        >
          <Pencil aria-hidden="true" /> Edit
        </Button>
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
