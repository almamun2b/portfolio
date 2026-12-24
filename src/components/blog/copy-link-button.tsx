"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui/toast";

/** Copies the address of the post, and says so for two seconds. */
export function CopyLinkButton({
  url,
  label,
  done,
  failed,
  className,
}: {
  url: string;
  label: string;
  done: string;
  failed: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      setCopied(false);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error(failed);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => void copy()}
        className={className}
      >
        {copied ? (
          <Check aria-hidden="true" className="size-4 text-success" />
        ) : (
          <Link2 aria-hidden="true" className="size-4" />
        )}
      </button>
      <span role="status" className="sr-only">
        {copied ? done : ""}
      </span>
    </>
  );
}
