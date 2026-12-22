"use client";

import { cn } from "cn";
import { ImageOff, ImagePlus, Maximize2 } from "lucide-react";
import { useState } from "react";

/** A chosen picture as it will look, on a button that opens it full size. */
export function ImagePreview({
  src,
  label,
  onOpen,
  className,
}: {
  src: string;
  /** What the picture is, e.g. "cover image". */
  label: string;
  onOpen: () => void;
  className?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === src)
    return (
      <div
        className={cn(
          "grid w-full place-items-center content-center gap-2 rounded-2xl border border-error/35 bg-error/10 p-4 text-center text-sm text-error",
          className,
        )}
      >
        <ImageOff aria-hidden="true" className="size-6" />
        This picture can&apos;t be opened. Choose another one.
      </div>
    );
  return (
    <button
      type="button"
      aria-label={`View the ${label} full size`}
      onClick={onOpen}
      className={cn(
        "group relative w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border-strong bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a preview of any address, before it is saved */}
      <img
        src={src}
        alt=""
        onError={() => {
          setBroken(src);
        }}
        className="absolute inset-0 size-full object-contain"
      />
      <span
        aria-hidden="true"
        className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full border border-border-strong bg-card-solid text-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        <Maximize2 className="size-4" />
      </span>
    </button>
  );
}

/** Where a picture goes before there is one. */
export function EmptyImage({
  title,
  hint,
  onChoose,
  className,
}: {
  title: string;
  hint: string;
  onChoose: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onChoose}
      className={cn(
        "flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-input bg-card p-5 text-center transition-colors hover:border-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      <ImagePlus
        aria-hidden="true"
        className="mb-1 size-6 text-primary-strong"
      />
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </button>
  );
}
