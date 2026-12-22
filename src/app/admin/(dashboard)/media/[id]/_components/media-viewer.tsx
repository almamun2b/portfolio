import { FileTypeIcon } from "@/components/ui/file-upload";
import type { MediaDTO } from "@/lib/dto";

/** The file itself: picture, player, or an icon for documents. */
export function MediaViewer({ media }: { media: MediaDTO }) {
  return (
    <div className="grid min-h-96 place-items-center overflow-hidden rounded-3xl border border-border-strong bg-muted p-2">
      {media.kind === "IMAGE" ? (
        // eslint-disable-next-line @next/next/no-img-element -- shows the stored file itself, not a resized copy
        <img
          src={media.url}
          alt={media.alt ?? ""}
          width={media.width ?? undefined}
          height={media.height ?? undefined}
          className="h-auto max-h-[80vh] w-auto max-w-full rounded-2xl object-contain"
        />
      ) : media.kind === "VIDEO" ? (
        <video
          src={media.url}
          controls
          preload="metadata"
          aria-label={media.alt ?? media.name}
          className="max-h-[80vh] w-full rounded-2xl"
        />
      ) : media.kind === "AUDIO" ? (
        <audio
          src={media.url}
          controls
          preload="metadata"
          aria-label={media.alt ?? media.name}
          className="w-full max-w-lg"
        />
      ) : media.mimeType === "application/pdf" ? (
        // The browser's own PDF reader. Where it has none, "Open" above still works.
        <iframe
          src={media.url}
          title={media.name}
          className="h-[80vh] w-full rounded-2xl bg-surface-light"
        />
      ) : (
        <FileTypeIcon
          type={media.mimeType}
          className="size-24 text-primary-strong"
        />
      )}
    </div>
  );
}
