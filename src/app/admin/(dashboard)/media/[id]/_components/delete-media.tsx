"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteMediaAction } from "@/server/modules/media/media.actions";

/** Off while something still shows the file; the server checks that again. */
export function DeleteMedia({
  id,
  name,
  inUse,
}: {
  id: string;
  name: string;
  inUse: number;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const remove = useConfirmAction({
    run: () => deleteMediaAction(null, { id }),
    successMessage: "File deleted.",
    onDone: () => {
      router.replace("/admin/media");
    },
  });
  return (
    <>
      <Button
        size="sm"
        variant="danger"
        disabled={inUse > 0}
        aria-describedby={inUse ? "delete-media-note" : undefined}
        onClick={() => {
          setConfirming(true);
        }}
      >
        <Trash2 aria-hidden="true" /> Delete file
      </Button>
      {inUse ? (
        <p
          id="delete-media-note"
          className="basis-full text-xs text-muted-foreground"
        >
          {`Used in ${String(inUse)} ${inUse === 1 ? "place" : "places"}, so it can't be deleted. Remove it there first.`}
        </p>
      ) : null}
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
            <strong className="text-foreground">{name}</strong> will be gone for
            good, and its link will stop working.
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
