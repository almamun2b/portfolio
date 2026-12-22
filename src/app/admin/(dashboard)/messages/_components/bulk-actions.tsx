"use client";

import { Archive, CircleCheck, Inbox, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  SelectionBar,
  useTableSelection,
} from "@/components/ui/table-selection";
import { toast } from "@/components/ui/toast";
import {
  changeMessagesAction,
  deleteMessagesAction,
} from "@/server/modules/messages/messages.actions";

const messages = (count: number) =>
  `${String(count)} ${count === 1 ? "message" : "messages"}`;

const CHANGES = {
  read: { done: "marked as read", none: "Those messages were already read." },
  archive: { done: "archived", none: "Those messages were already archived." },
  restore: {
    done: "moved back to the inbox",
    none: "Those messages were already in the inbox.",
  },
} as const;

/** What can be done with the ticked messages. `archived`: the list shows only archived ones. */
export function BulkActions({ archived }: { archived: boolean }) {
  const { selected, setSelected } = useTableSelection();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const finish = () => {
    setSelected([]);
    router.refresh();
  };
  const change = (to: keyof typeof CHANGES) => {
    startTransition(async () => {
      const result = await changeMessagesAction(null, {
        ids: selected,
        change: to,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { count } = result.data;
      if (count) toast.success(`${messages(count)} ${CHANGES[to].done}.`);
      else toast.info(CHANGES[to].none);
      finish();
    });
  };
  const remove = useConfirmAction({
    run: () => deleteMessagesAction(null, { ids: selected }),
    successMessage: `${messages(selected.length)} deleted.`,
    onDone: () => {
      setConfirming(false);
      finish();
    },
  });

  return (
    <>
      <SelectionBar noun="message">
        {archived ? (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => {
              change("restore");
            }}
          >
            <Inbox aria-hidden="true" /> Move to inbox
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => {
                change("read");
              }}
            >
              <CircleCheck aria-hidden="true" /> Mark as read
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => {
                change("archive");
              }}
            >
              <Archive aria-hidden="true" /> Archive
            </Button>
          </>
        )}
        <Button
          variant="outline"
          size="sm"
          className="text-error"
          disabled={pending}
          onClick={() => {
            setConfirming(true);
          }}
        >
          <Trash2 aria-hidden="true" /> Delete
        </Button>
      </SelectionBar>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) {
            remove.clearError();
            setConfirming(false);
          }
        }}
        title={`Delete ${messages(selected.length)}?`}
        description="This removes them for good. It can't be undone."
        confirmLabel={`Delete ${messages(selected.length)}`}
        tone="danger"
        pending={remove.pending}
        error={remove.error}
        onConfirm={remove.confirm}
      />
    </>
  );
}
