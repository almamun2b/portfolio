"use client";

import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { MediaDTO } from "@/lib/dto";
import { MediaThumb } from "./media-thumb";
import type { useMediaSearch } from "./use-media-search";

/** The library's files as buttons; `chosenId` marks the one that is picked. */
export function LibraryResults({
  library,
  noun,
  chosenId,
  onChoose,
}: {
  library: ReturnType<typeof useMediaSearch>;
  noun: string;
  chosenId: string | undefined;
  onChoose: (media: MediaDTO) => void;
}) {
  if (library.error)
    return (
      <p role="alert" className="py-10 text-center text-sm text-error">
        The library could not load. Close this window and try again.
      </p>
    );
  if (!library.items.length)
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"
      >
        {library.loading ? (
          <>
            <Spinner /> Loading
          </>
        ) : library.query ? (
          `No ${noun}s match.`
        ) : (
          `No ${noun}s in the library yet.`
        )}
      </p>
    );
  return (
    <>
      <ul
        aria-label="Library"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {library.items.map((media) => (
          <li key={media.id} className="min-w-0">
            <button
              type="button"
              aria-pressed={media.id === chosenId}
              onClick={() => {
                onChoose(media);
              }}
              className={cn(
                "flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-card text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                media.id === chosenId
                  ? "border-primary bg-primary/10 ring-2 ring-primary"
                  : "border-border-strong",
              )}
            >
              <MediaThumb media={media} sizes="12rem" />
              <span className="w-full truncate px-2.5 py-2 text-xs font-medium">
                {media.name}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {library.more ? (
        <Button
          variant="outline"
          size="sm"
          className="self-center"
          loading={library.loading}
          onClick={library.more}
        >
          Show more
        </Button>
      ) : null}
    </>
  );
}
