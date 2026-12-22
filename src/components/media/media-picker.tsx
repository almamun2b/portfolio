"use client";

import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { UploadButton } from "@/components/ui/file-upload";
import { InputGroup } from "@/components/ui/input-group";
import { LoadingBar, Spinner } from "@/components/ui/spinner";
import type { MediaDTO } from "@/lib/dto";
import {
  acceptFor,
  KIND_LABELS,
  MEDIA_LIMITS,
  type MediaKind,
} from "@/lib/media/rules";
import { MediaThumb } from "./media-thumb";
import { sendFile } from "./send-file";
import { useMediaSearch } from "./use-media-search";

function Results({
  library,
  noun,
  onPick,
}: {
  library: ReturnType<typeof useMediaSearch>;
  noun: string;
  onPick: (media: MediaDTO) => void;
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
          `No ${noun}s yet. Upload the first one.`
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
              onClick={() => {
                onPick(media);
              }}
              className="flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-border-strong bg-card text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <MediaThumb media={media} sizes="12rem" />
              <span className="truncate px-2.5 py-2 text-xs font-medium">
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

function PickerBody({
  kind,
  onPick,
}: {
  kind: MediaKind;
  onPick: (media: MediaDTO) => void;
}) {
  const library = useMediaSearch(kind);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const noun = KIND_LABELS[kind].toLowerCase();

  const upload = async (file: File) => {
    setError(null);
    setPercent(0);
    try {
      // A new upload is what the person came for, so it is chosen right away.
      onPick(await sendFile(file, { kinds: [kind], onProgress: setPercent }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The upload failed.");
      setPercent(null);
    }
  };

  return (
    <div className="flex min-h-80 flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <InputGroup
            type="search"
            aria-label={`Search ${noun}s`}
            placeholder="Search by name or description"
            value={library.query}
            onChange={(event) => {
              library.search(event.target.value);
            }}
          />
        </div>
        <UploadButton
          accept={acceptFor([kind])}
          maxSize={MEDIA_LIMITS[kind]}
          loading={percent !== null}
          onFiles={([file]) => {
            if (file) void upload(file);
          }}
        >
          Upload {noun}
        </UploadButton>
      </div>
      {percent === null ? null : (
        <LoadingBar label={`Uploading the ${noun}`} value={percent} size="sm" />
      )}
      {error ? (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      ) : null}
      <Results library={library} noun={noun} onPick={onPick} />
    </div>
  );
}

/**
 * Lets the person choose one library file: `await pick("IMAGE")` gives it, or
 * null when they close the window. Render `picker` anywhere in the component.
 */
export function useMediaPicker() {
  const [kind, setKind] = useState<MediaKind | null>(null);
  const answer = useRef<((media: MediaDTO | null) => void) | null>(null);

  const finish = (media: MediaDTO | null) => {
    answer.current?.(media);
    answer.current = null;
    setKind(null);
  };
  const pick = useCallback(
    (wanted: MediaKind) =>
      new Promise<MediaDTO | null>((resolve) => {
        answer.current?.(null);
        answer.current = resolve;
        setKind(wanted);
      }),
    [],
  );

  return {
    pick,
    // Outside the form it is opened from, so Enter in the search can't submit that form.
    picker: kind
      ? createPortal(
          <Dialog
            open
            size="lg"
            title={`Choose ${/^[aeiou]/i.test(KIND_LABELS[kind]) ? "an" : "a"} ${KIND_LABELS[kind].toLowerCase()}`}
            onOpenChange={(open) => {
              if (!open) finish(null);
            }}
          >
            <PickerBody kind={kind} onPick={finish} />
          </Dialog>,
          document.body,
        )
      : null,
  };
}
