"use client";

import { cn } from "cn";
import { TriangleAlert } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { Input, Label } from "./field";

/**
 * Confirmation for destructive or disruptive actions. `confirmPhrase` makes
 * the user type something (e.g. the email being deleted) before the confirm
 * button enables. The caller owns `pending` and closes the dialog on success;
 * `error` shows a failed attempt inside the dialog.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  confirmPhrase,
  pending = false,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "warning" | "danger";
  confirmPhrase?: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  const id = useId();
  const blocked = confirmPhrase !== undefined && typed.trim() !== confirmPhrase;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setTyped("");
        onOpenChange(next);
      }}
      title={title}
      size="sm"
    >
      <div className="flex flex-col gap-5">
        <div className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
          {tone === "default" ? null : (
            <TriangleAlert
              aria-hidden="true"
              className={cn(
                "mt-0.5 size-5 shrink-0",
                tone === "danger" ? "text-error" : "text-warning",
              )}
            />
          )}
          <div className="min-w-0">{description}</div>
        </div>
        {confirmPhrase !== undefined ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor={id}>
              Type{" "}
              <strong className="font-mono text-foreground">
                {confirmPhrase}
              </strong>{" "}
              to confirm
            </Label>
            <Input
              id={id}
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
            />
          </div>
        ) : null}
        {error ? (
          <p
            id={`${id}-error`}
            role="alert"
            className="text-sm font-medium text-error"
          >
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {cancelLabel}
          </Button>
          <Button
            onClick={onConfirm}
            disabled={blocked}
            loading={pending}
            variant={tone === "danger" ? "danger" : "primary"}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
