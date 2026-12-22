"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
    <Card className="flex flex-col items-start gap-3 p-5 sm:p-6">
      <h2 className="font-semibold">Delete this file</h2>
      <p id="delete-media-note" className="text-sm text-muted-foreground">
        {inUse
          ? `It is used in ${String(inUse)} ${inUse === 1 ? "place" : "places"}. Remove it there first.`
          : "Removes the file and its link for good."}
      </p>
      <Button
        variant="danger"
        disabled={inUse > 0}
        aria-describedby="delete-media-note"
        onClick={() => {
          setConfirming(true);
        }}
      >
        <Trash2 aria-hidden="true" /> Delete file
      </Button>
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
    </Card>
  );
}
