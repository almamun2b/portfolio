"use client";

import { cn } from "cn";
import { Pencil } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { MediaDTO } from "@/lib/dto";
import { MediaThumb } from "./media-thumb";
import type { useMediaSearch } from "./use-media-search";

/**
 * The library's files, in the one part of the window that scrolls. A press
 * chooses a file, a double press uses it at once, and the pencil beside a
 * picture's name opens its description.
 */
export function LibraryResults({
  library,
  noun,
  chosenId,
  onChoose,
  onUse,
  onDescribe,
}: {
  library: ReturnType<typeof useMediaSearch>;
  noun: string;
  chosenId: string | undefined;
  onChoose: (media: MediaDTO) => void;
  onUse: (media: MediaDTO) => void;
  onDescribe: ((media: MediaDTO) => void) | undefined;
}) {
  if (library.error)
    return (
      <p role="alert" className="flex-1 py-10 text-center text-sm text-error">
        The library could not load. Close this window and try again.
      </p>
    );
  if (!library.items.length)
    return (
      <p
        role="status"
        className="flex flex-1 items-center justify-center gap-2 py-10 text-sm text-muted-foreground"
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
    <div className="-mx-1 flex min-h-48 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-1">
      <ul
        aria-label="Library"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {library.items.map((media) => (
          <li
            key={media.id}
            className={cn(
              "relative min-w-0 overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary has-[[aria-pressed]:focus-visible]:outline-2 has-[[aria-pressed]:focus-visible]:outline-offset-2 has-[[aria-pressed]:focus-visible]:outline-ring",
              media.id === chosenId
                ? "border-primary bg-primary/10 ring-2 ring-primary"
                : "border-border-strong",
            )}
          >
            <button
              type="button"
              aria-pressed={media.id === chosenId}
              onClick={() => {
                onChoose(media);
              }}
              onDoubleClick={() => {
                onUse(media);
              }}
              className="flex w-full cursor-pointer flex-col text-left outline-none select-none"
            >
              <MediaThumb media={media} sizes="12rem" />
              <span
                className={cn(
                  "flex w-full min-w-0 flex-col gap-0.5 py-2 pl-2.5 text-xs",
                  onDescribe ? "pr-10" : "pr-2.5",
                )}
              >
                <span className="truncate font-medium">{media.name}</span>
                <span
                  className="truncate text-muted-foreground"
                  title={media.fileName}
                >
                  {media.fileName}
                </span>
              </span>
            </button>
            {onDescribe ? (
              <IconButton
                size="icon-xs"
                variant="ghost"
                label={`Edit the description of ${media.name}`}
                className="absolute right-0.5 bottom-0.5"
                onClick={() => {
                  onDescribe(media);
                }}
              >
                <Pencil aria-hidden="true" />
              </IconButton>
            ) : null}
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
    </div>
  );
}
