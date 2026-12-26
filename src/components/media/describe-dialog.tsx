"use client";

import { ALT_LABEL } from "@/lib/alt-text";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldIds } from "@/components/ui/field";
import { CountedTextarea } from "@/components/ui/input-group";
import { updateMediaAction } from "@/server/modules/media/media.actions";
import { ALT_HINT, type ChosenMedia } from "./chosen";

/**
 * A small window over the picker for a picture's alt text. A library file keeps
 * it for the next time; a picture from a web address carries it along.
 */
export function DescribeDialog({
  media,
  onSaved,
  onClose,
}: {
  media: ChosenMedia;
  onSaved: (alt: string | null) => void;
  onClose: () => void;
}) {
  const [alt, setAlt] = useState(media.alt ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const save = () => {
    startTransition(async () => {
      const text = alt.trim();
      if (media.id) {
        const { id, name } = media;
        const result = await updateMediaAction(null, { id, name, alt: text });
        if (!result.ok) {
          setError(result.fieldErrors?.alt?.[0] ?? result.error);
          return;
        }
      }
      onSaved(text || null);
      onClose();
    });
  };

  return (
    <Dialog
      open
      size="sm"
      title={ALT_LABEL}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <div className="flex flex-col gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- may be any address, before it is saved */}
        <img
          src={media.url}
          alt=""
          className="max-h-48 w-full rounded-2xl border border-border-strong bg-muted object-contain"
        />
        <Field
          id="describe-alt"
          label={ALT_LABEL}
          hint={ALT_HINT}
          error={error}
        >
          <CountedTextarea
            data-autofocus=""
            autoGrow
            rows={2}
            maxLength={300}
            value={alt}
            onChange={(event) => {
              setAlt(event.target.value);
            }}
            {...fieldIds("describe-alt", { hint: ALT_HINT, error })}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={pending} onClick={save}>
            Save alt text
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
