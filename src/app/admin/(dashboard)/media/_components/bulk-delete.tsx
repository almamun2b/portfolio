"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import {
  SelectionBar,
  useTableSelection,
} from "@/components/ui/table-selection";
import { toast } from "@/components/ui/toast";
import type { DeletedMediaDTO } from "@/lib/dto";
import { deleteMediaFilesAction } from "@/server/modules/media/media.actions";

const files = (count: number) =>
  `${String(count)} ${count === 1 ? "file" : "files"}`;

/** Deletes the ticked files. Those a post or project shows stay, and a window says which. */
export function BulkDelete() {
  const { selected, setSelected } = useTableSelection();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DeletedMediaDTO | null>(null);

  const remove = () => {
    setError(null);
    startTransition(async () => {
      const answer = await deleteMediaFilesAction(null, { ids: selected });
      if (!answer.ok) {
        setError(answer.error);
        return;
      }
      const { deleted, kept } = answer.data;
      if (deleted) toast.success(`${files(deleted)} deleted.`);
      if (kept.length) setResult(answer.data);
      setSelected([]);
      setConfirming(false);
    });
  };

  return (
    <>
      <SelectionBar noun="file" inline>
        <Button
          variant="outline"
          size="sm"
          className="text-error max-sm:px-2.5"
          onClick={() => {
            setConfirming(true);
          }}
        >
          <Trash2 aria-hidden="true" />
          <span className="max-sm:sr-only">Delete</span>
        </Button>
      </SelectionBar>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) {
            setError(null);
            setConfirming(false);
          }
        }}
        title={`Delete ${files(selected.length)}?`}
        description="This removes them for good, and their links stop working. Files that a post or project still shows are kept."
        confirmLabel={`Delete ${files(selected.length)}`}
        tone="danger"
        pending={pending}
        error={error}
        onConfirm={remove}
      />
      {result ? (
        <Dialog
          open
          size="md"
          title={`${files(result.kept.length)} not deleted`}
          description={
            result.deleted
              ? `${files(result.deleted)} deleted. These are still there:`
              : "These are still there:"
          }
          onOpenChange={(open) => {
            if (!open) setResult(null);
          }}
        >
          <div className="flex flex-col gap-5">
            <ul className="flex flex-col gap-3">
              {result.kept.map(({ id, name, reason }) => (
                <li key={id} className="text-sm">
                  <p className="font-medium [overflow-wrap:anywhere]">{name}</p>
                  <p className="text-muted-foreground">{reason}</p>
                </li>
              ))}
            </ul>
            <Button
              className="self-end"
              data-autofocus=""
              onClick={() => {
                setResult(null);
              }}
            >
              OK
            </Button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
