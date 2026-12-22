"use client";

import type { Editor } from "@tiptap/core";
import { Link2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SAFE_HREF } from "@/lib/rich-text/schema";

import { ToolbarButton } from "./toolbar-button";

/** "example.com" is meant as a web address; paths, anchors and mail links stay as typed. */
const toHref = (value: string) =>
  SAFE_HREF.test(value)
    ? value
    : /^[^\s/:]+\.[^\s:]+$/.test(value)
      ? `https://${value}`
      : "";

export function LinkControl({
  editor,
  active,
}: {
  editor: Editor;
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  const change = (next: boolean) => {
    setOpen(next);
    setError(false);
    if (next)
      setValue((editor.getAttributes("link").href as string | undefined) ?? "");
  };
  const apply = () => {
    const href = toHref(value.trim());
    if (value.trim() && !href) {
      setError(true);
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (href) chain.setLink({ href }).run();
    else chain.unsetLink().run();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger>
        <ToolbarButton icon={Link2} label="Link" active={active} />
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3">
        <label className="mb-1 block text-xs font-medium" htmlFor="rte-link">
          Address (leave empty to remove)
        </label>
        <div className="flex gap-2">
          <Input
            id="rte-link"
            value={value}
            data-autofocus=""
            placeholder="https:// or /contact"
            aria-invalid={error}
            onChange={(event) => {
              setValue(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              apply();
            }}
          />
          <Button size="sm" onClick={apply}>
            Set
          </Button>
        </div>
        {error ? (
          <p role="alert" className="mt-1 text-xs text-error">
            That is not a web, mail or site address.
          </p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
