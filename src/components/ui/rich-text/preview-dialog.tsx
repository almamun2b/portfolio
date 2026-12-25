"use client";

import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { RadioGroup } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";

export type RenderPreview = (
  html: string,
) => Promise<{ ok: true; html: string } | { ok: false; error: string }>;

/** The article as the site shows it: the server cleans it the way saving does. Nothing is saved. */
export function PreviewDialog({
  editor,
  render,
  onClose,
}: {
  editor: Editor;
  render: RenderPreview;
  onClose: () => void;
}) {
  const [size, setSize] = useState("desktop");
  const [result, setResult] = useState<Awaited<
    ReturnType<RenderPreview>
  > | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let gone = false;
    void render(editor.getHTML())
      .catch(() => ({ ok: false, error: "The preview didn't load." }) as const)
      .then((next) => {
        if (!gone) setResult(next);
      });
    return () => {
      gone = true;
    };
  }, [editor, render, tries]);

  return (
    <Dialog
      open
      onOpenChange={onClose}
      title="Preview"
      description="How the post looks on the site. Nothing is saved."
      size="xl"
    >
      <div className="flex flex-col gap-4">
        <RadioGroup
          label="Screen"
          hideLabel
          size="sm"
          orientation="horizontal"
          options={[
            { value: "desktop", label: "Desktop" },
            { value: "phone", label: "Phone" },
          ]}
          value={size}
          onValueChange={setSize}
        />
        <div
          tabIndex={0}
          role="region"
          aria-label="Preview of the post"
          aria-busy={!result}
          className={cn(
            "mx-auto h-[60dvh] w-full overflow-y-auto rounded-2xl border border-border-strong bg-background p-5 focus-visible:outline-2 focus-visible:outline-ring",
            size === "phone" ? "max-w-[375px]" : "max-w-[54rem] sm:p-8",
          )}
        >
          {result === null ? (
            <div className="grid h-full place-items-center">
              <Spinner />
            </div>
          ) : result.ok ? (
            // Sanitized by the server, exactly as a saved post is.
            <div
              className="rich-text"
              dangerouslySetInnerHTML={{ __html: result.html }}
            />
          ) : (
            <div className="grid h-full place-content-center justify-items-center gap-3 text-center">
              <p role="alert" className="text-sm text-error">
                {result.error}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setResult(null);
                  setTries(tries + 1);
                }}
              >
                Try again
              </Button>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
