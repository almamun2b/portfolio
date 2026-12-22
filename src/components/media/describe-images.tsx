"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import type { MediaDTO } from "@/lib/dto";
import { updateMediaAction } from "@/server/modules/media/media.actions";
import { ALT_HINT } from "./chosen-image";
import { MediaThumb } from "./media-thumb";

/** Alt text for pictures that were just uploaded, while you still know what they show. */
export function DescribeImages({ images }: { images: MediaDTO[] }) {
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const changed = images.filter(({ id }) => {
    const text = texts[id]?.trim() ?? "";
    return text !== (saved[id] ?? "");
  });

  const save = () => {
    startTransition(async () => {
      for (const { id, name } of changed) {
        const alt = texts[id]?.trim() ?? "";
        const result = await updateMediaAction(null, { id, name, alt });
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setSaved((before) => ({ ...before, [id]: alt }));
      }
      toast.success("Descriptions saved.");
    });
  };

  if (!images.length) return null;
  return (
    <section aria-labelledby="describe-title" className="flex flex-col gap-3">
      <div>
        <h3 id="describe-title" className="text-sm font-semibold">
          Describe the pictures (alt text)
        </h3>
        <p className="text-xs text-muted-foreground">{ALT_HINT}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {images.map((media) => (
          <li key={media.id} className="flex items-center gap-3">
            <MediaThumb
              media={media}
              sizes="3.5rem"
              className="w-14 shrink-0 rounded-xl"
            />
            <Input
              aria-label={`Description of ${media.name}`}
              placeholder={media.name}
              maxLength={300}
              autoComplete="off"
              value={texts[media.id] ?? ""}
              onChange={(event) => {
                const { value } = event.target;
                setTexts((before) => ({ ...before, [media.id]: value }));
              }}
            />
          </li>
        ))}
      </ul>
      <Button
        variant="outline"
        className="self-start"
        disabled={!changed.length}
        loading={pending}
        onClick={save}
      >
        Save descriptions
      </Button>
    </section>
  );
}
