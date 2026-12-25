import { cn } from "cn";
import { Lock } from "lucide-react";
import Image from "next/image";
import { FileTypeIcon } from "@/components/ui/file-upload";
import type { MediaDTO } from "@/lib/dto";

/** Square-ish preview of a library file. Decorative: its name is always beside it. */
export function MediaThumb({
  media,
  sizes = "(min-width: 1280px) 15rem, (min-width: 640px) 33vw, 50vw",
  bare = false,
  className,
}: {
  media: MediaDTO;
  sizes?: string;
  /** Too small for the labels on it. */
  bare?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative grid aspect-[4/3] w-full place-items-center overflow-hidden bg-muted text-muted-foreground",
        className,
      )}
    >
      {media.kind === "IMAGE" ? (
        <Image
          src={media.url}
          alt=""
          fill
          sizes={sizes}
          unoptimized={!media.optimizable}
          className="object-cover"
        />
      ) : (
        <FileTypeIcon
          type={media.mimeType}
          className={bare ? "size-5" : "size-9"}
        />
      )}
      {!bare && media.visibility === "PRIVATE" ? (
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border border-border-strong bg-card-solid px-2 py-0.5 text-xs font-medium text-foreground">
          <Lock aria-hidden="true" className="size-3" /> Private
        </span>
      ) : null}
      {bare || media.kind === "IMAGE" ? null : (
        <span className="absolute right-2 bottom-2 rounded-full border border-border-strong bg-card-solid px-2 py-0.5 text-xs font-medium text-foreground uppercase">
          {media.url.split(".").at(-1)}
        </span>
      )}
    </span>
  );
}
