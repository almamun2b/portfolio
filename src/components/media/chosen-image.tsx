"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldIds } from "@/components/ui/field";
import type { MediaDTO } from "@/lib/dto";
import { updateMediaAction } from "@/server/modules/media/media.actions";

export const ALT_HINT =
  "Say what the picture shows. Screen readers read it aloud and search engines use it. Leave it empty only for pure decoration.";

/** What was picked. A picture from a web address isn't in the library, so its `id` is empty. */
export type ChosenMedia = Pick<
  MediaDTO,
  "id" | "name" | "alt" | "url" | "width" | "height"
>;

/**
 * The last step for a picture: its alt text, asked while it is in front of you.
 * A first description is kept in the library; a different one later belongs to
 * this place only.
 */
export function ChosenImage({
  media,
  onUse,
}: {
  media: ChosenMedia;
  onUse: (media: ChosenMedia) => void;
}) {
  const [alt, setAlt] = useState(media.alt ?? "");
  const [saving, setSaving] = useState(false);
  const aria = fieldIds("chosen-alt", { hint: ALT_HINT });

  const use = async () => {
    const text = alt.trim();
    if (text && !media.alt && media.id) {
      setSaving(true);
      // Not worth stopping for: the text goes with the picture either way.
      await updateMediaAction(null, {
        id: media.id,
        name: media.name,
        alt: text,
      });
    }
    onUse({ ...media, alt: text || null });
  };

  return (
    <div className="sticky -bottom-6 z-10 -mx-5 -mb-6 flex flex-col gap-3 rounded-b-3xl border-t border-border-strong bg-popover px-5 py-4 sm:-mx-6 sm:flex-row sm:items-start sm:px-6">
      {/* eslint-disable-next-line @next/next/no-img-element -- may be any address, before it is saved */}
      <img
        src={media.url}
        alt=""
        className="hidden size-20 shrink-0 self-center rounded-2xl border border-border-strong bg-muted object-cover sm:block"
      />
      <div className="min-w-0 flex-1">
        <Field id="chosen-alt" label="Description (alt text)" hint={ALT_HINT}>
          <Input
            {...aria}
            value={alt}
            maxLength={300}
            autoComplete="off"
            onChange={(event) => {
              setAlt(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") void use();
            }}
          />
        </Field>
      </div>
      <Button className="sm:mt-7" loading={saving} onClick={() => void use()}>
        Use this image
      </Button>
    </div>
  );
}
