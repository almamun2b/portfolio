"use client";

import { useId, useState } from "react";
import { useMediaPicker } from "@/components/media/media-picker";
import { Lightbox } from "@/components/ui/lightbox";
import type { ProjectShotDTO } from "@/lib/dto";
import { fieldOf } from "./field-target";
import { useFormState } from "./form-state";
import { EmptyImage } from "./image-preview";
import { ShotCard } from "./shot-card";

type Row = ProjectShotDTO & { key: number };

/**
 * Screenshots of a project, shown as pictures: uploaded, from the library, or
 * from a web address. They travel as one JSON hidden input named `name`. Needs
 * JS; leave it empty to use the designed cover illustration.
 */
export function ShotsField({
  name,
  defaultValue = [],
}: {
  name: string;
  defaultValue?: ProjectShotDTO[];
}) {
  const id = useId();
  const { errors } = useFormState();
  // One of a single picture ("media.0.alt") shows here as well.
  const error = Object.entries(errors).find(
    ([key]) => fieldOf(key) === name,
  )?.[1][0];
  const [rows, setRows] = useState<Row[]>(
    defaultValue.map((shot, key) => ({ ...shot, key })),
  );
  const [nextKey, setNextKey] = useState(defaultValue.length);
  const [viewing, setViewing] = useState<number | null>(null);
  const { pick, picker } = useMediaPicker();

  const patch = (key: number, change: Partial<ProjectShotDTO>) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  };
  const choose = async (key?: number) => {
    const media = await pick("IMAGE", { address: true });
    if (!media) return;
    const { url: src, alt, width, height } = media;
    const tall = width !== null && height !== null && height > width;
    const picture = {
      src,
      alt: alt ?? "",
      width: width ?? 1440,
      height: height ?? 900,
    };
    if (key !== undefined) {
      patch(key, picture);
      return;
    }
    setRows((current) => [
      ...current,
      { ...picture, device: tall ? "mobile" : "desktop", key: nextKey },
    ]);
    setNextKey(nextKey + 1);
  };
  const shots = rows.map(({ key: _key, ...shot }) => shot);

  return (
    <fieldset
      data-field={name}
      className="flex min-w-0 flex-col gap-3"
      aria-describedby={`${id}-hint`}
    >
      <legend className="text-sm font-medium">Screenshots (optional)</legend>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Shown in this order. The alt text is also the caption of the enlarged
        picture; screen readers and search engines use it too. Without any
        screenshots, the case study shows the designed cover illustration.
      </p>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {rows.map((row, index) => (
          <ShotCard
            key={row.key}
            shot={row}
            number={index + 1}
            onChange={(change) => {
              patch(row.key, change);
            }}
            onReplace={() => void choose(row.key)}
            onRemove={() => {
              setRows((c) => c.filter((r) => r.key !== row.key));
            }}
            onOpen={() => {
              setViewing(index);
            }}
          />
        ))}
        <li>
          <EmptyImage
            title="Add a screenshot"
            hint="Upload one or pick it from the library."
            className="h-full min-h-48 rounded-3xl"
            onChoose={() => void choose()}
          />
        </li>
      </ul>
      <Lightbox
        open={viewing !== null}
        onOpenChange={() => {
          setViewing(null);
        }}
        title="Screenshots"
        index={viewing ?? 0}
        onIndexChange={setViewing}
        images={shots.map((shot) => ({ ...shot, unoptimized: true }))}
      />
      {picker}
      <input type="hidden" name={name} value={JSON.stringify(shots)} />
      {error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
