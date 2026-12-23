"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

/** Copies the file's full address. */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(url, location.href).href);
      setCopied(true);
      toast.success("Link copied.");
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      toast.error("The browser didn't allow copying.");
    }
  };
  return (
    <Button variant="outline" onClick={() => void copy()}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      Copy link
    </Button>
  );
}
