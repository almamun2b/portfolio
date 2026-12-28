"use client";

import { ExternalLink, KeyRound, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useConfirmAction } from "@/components/forms/use-confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PROVIDER_INFO, type AiKeyDTO } from "@/lib/assistant/models";
import { formatDateTime } from "@/lib/format";
import { deleteAiKeyAction } from "@/server/modules/ai-models/ai-models.actions";
import { AiKeyDialog } from "./ai-key-dialog";

function KeyRow({ saved }: { saved: AiKeyDTO }) {
  const { provider, state, end, savedAt } = saved;
  const { label, keyUrl, hint } = PROVIDER_INFO[provider];
  const router = useRouter();
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const remove = useConfirmAction({
    run: () => deleteAiKeyAction(null, { provider }),
    successMessage: `The key for ${label} is deleted.`,
    onDone: () => {
      setOpen(null);
      router.refresh();
    },
  });

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{label}</h3>
          {state === "saved" ? (
            <Badge variant="success">Key saved, ends in {end}</Badge>
          ) : state === "unreadable" ? (
            <Badge variant="danger">Save the key again</Badge>
          ) : (
            <Badge variant="outline">No key</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {state === "unreadable"
            ? "This key can't be opened: AUTH_SECRET of the site is not the one it was saved with."
            : hint}
          {state === "saved" && savedAt
            ? ` Saved ${formatDateTime(savedAt)}.`
            : null}
        </p>
        <a
          href={keyUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-6 w-fit items-center gap-1.5 text-sm font-medium text-primary-strong underline-offset-4 hover:underline"
        >
          Get a key from {label}
          <ExternalLink aria-hidden="true" className="size-3.5" />
          <span className="sr-only">(opens a new tab)</span>
        </a>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setOpen("edit");
          }}
        >
          <KeyRound aria-hidden="true" />
          {state === "none" ? "Add key" : "Replace key"}
          <span className="sr-only"> for {label}</span>
        </Button>
        {state === "none" ? null : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setOpen("delete");
            }}
          >
            <Trash2 aria-hidden="true" /> Delete
            <span className="sr-only"> the key for {label}</span>
          </Button>
        )}
      </div>
      <AiKeyDialog
        provider={provider}
        open={open === "edit"}
        onOpenChange={(next) => {
          setOpen(next ? "edit" : null);
        }}
      />
      <ConfirmDialog
        open={open === "delete"}
        onOpenChange={(next) => {
          setOpen(next ? "delete" : null);
          remove.clearError();
        }}
        title={`Delete the key for ${label}?`}
        description="Its models stop answering right away. The key itself stays valid at the company until you delete it there too."
        confirmLabel="Delete key"
        tone="danger"
        pending={remove.pending}
        error={remove.error}
        onConfirm={remove.confirm}
      />
    </li>
  );
}

export function AiKeysCard({ keys }: { keys: AiKeyDTO[] }) {
  return (
    <Card className="flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">API keys</h2>
        <p className="text-sm text-muted-foreground">
          One key opens all models of its company. Keys are stored encrypted,
          and after saving nobody can read them here again, only replace them.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {keys.map((saved) => (
          <KeyRow key={saved.provider} saved={saved} />
        ))}
      </ul>
    </Card>
  );
}
