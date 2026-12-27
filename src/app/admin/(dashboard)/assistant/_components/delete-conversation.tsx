"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteConversationAction } from "@/server/modules/assistant/assistant.actions";

export function DeleteConversation({ id }: { id: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const remove = useConfirmAction({
    run: () => deleteConversationAction(null, { id }),
    successMessage: "Conversation deleted.",
    onDone: () => {
      router.replace("/admin/assistant");
    },
  });
  return (
    <>
      <Button
        variant="outline"
        className="text-error"
        onClick={() => {
          setConfirming(true);
        }}
      >
        <Trash2 aria-hidden="true" /> Delete
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) {
            remove.clearError();
            setConfirming(false);
          }
        }}
        title="Delete this conversation?"
        description="The visitor's questions and the answers are removed for good, for the visitor as well."
        confirmLabel="Delete conversation"
        tone="danger"
        pending={remove.pending}
        error={remove.error}
        onConfirm={remove.confirm}
      />
    </>
  );
}
