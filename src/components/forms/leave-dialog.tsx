"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { onAskToLeave } from "./leave-guard";

/** "Leave without saving?", for every form that watches for it. */
export function LeaveDialog() {
  const router = useRouter();
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => onAskToLeave(setHref), []);
  return (
    <ConfirmDialog
      open={href !== null}
      onOpenChange={(open) => {
        if (!open) setHref(null);
      }}
      title="Leave without saving?"
      description="Your changes on this page are not saved yet and will be lost."
      confirmLabel="Leave page"
      cancelLabel="Stay here"
      tone="warning"
      onConfirm={() => {
        if (href) router.push(href as Route);
        setHref(null);
      }}
    />
  );
}
