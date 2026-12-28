"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function DeleteChat({ onDelete }: { onDelete: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      await onDelete();
      setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That didn't work.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <IconButton
        label="Delete this conversation"
        size="icon-xs"
        className="-my-1 text-muted-foreground"
        onClick={() => {
          setOpen(true);
        }}
      >
        <Trash2 aria-hidden="true" />
      </IconButton>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete this conversation?"
        description="Your questions and the answers are removed from this site for good."
        confirmLabel="Delete"
        tone="danger"
        pending={pending}
        error={error}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
