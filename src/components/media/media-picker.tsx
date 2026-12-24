"use client";

import { cn } from "cn";
import { Search } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@/components/ui/dialog";
import { FileDropzone } from "@/components/ui/file-upload";
import { InputGroup } from "@/components/ui/input-group";
import { formatBytes } from "@/lib/files";
import {
  acceptFor,
  KIND_LABELS,
  MEDIA_LIMITS,
  type MediaKind,
} from "@/lib/media/rules";
import { AddressField } from "./address-field";
import type { ChosenMedia } from "./chosen";
import { ChosenBar } from "./chosen-bar";
import { DescribeDialog } from "./describe-dialog";
import { LibraryResults } from "./library-results";
import { sendFile } from "./send-file";
import { useMediaSearch } from "./use-media-search";

const article = (noun: string) =>
  `${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun}`;

function PickerBody({
  kind,
  address,
  onPick,
}: {
  kind: MediaKind;
  address: boolean;
  onPick: (media: ChosenMedia) => void;
}) {
  const library = useMediaSearch(kind);
  const [chosen, setChosen] = useState<ChosenMedia | null>(null);
  const [describing, setDescribing] = useState<ChosenMedia | null>(null);
  const [typing, setTyping] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const noun = KIND_LABELS[kind].toLowerCase();

  const upload = async (file: File) => {
    setError(null);
    setUploaded(null);
    setPercent(0);
    try {
      const media = await sendFile(file, {
        kinds: [kind],
        onProgress: setPercent,
      });
      library.add(media);
      setChosen(media);
      setUploaded(`${file.name} uploaded`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The upload failed.");
    }
    setPercent(null);
  };

  return (
    <>
      <FileDropzone
        compact
        // A phone has room for one of the two.
        className={cn("shrink-0", typing && "max-sm:hidden")}
        accept={acceptFor([kind])}
        maxSize={MEDIA_LIMITS[kind]}
        label={`Drop ${article(noun)} here, or choose one`}
        hint={`Up to ${formatBytes(MEDIA_LIMITS[kind])}. It is added to the media library.`}
        uploading={percent === null ? null : { percent }}
        uploaded={uploaded}
        onFiles={([file]) => {
          if (file) void upload(file);
        }}
      />
      {address ? (
        <AddressField
          open={typing}
          onOpenChange={setTyping}
          onFound={setChosen}
          onCleared={() => {
            // Only a picture that came from the address goes with it.
            setChosen((media) => (media?.id === "" ? null : media));
          }}
        />
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      ) : null}
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-semibold">Or pick one you uploaded</h3>
        <InputGroup
          type="search"
          size="sm"
          className="sm:w-72"
          before={<Search aria-hidden="true" />}
          aria-label={`Search ${noun}s`}
          placeholder="Search by name or description"
          value={library.query}
          onChange={(event) => {
            library.search(event.target.value);
          }}
        />
      </div>
      <LibraryResults
        library={library}
        noun={noun}
        chosenId={chosen?.id}
        onChoose={setChosen}
        onUse={onPick}
        onDescribe={kind === "IMAGE" ? setDescribing : undefined}
      />
      <ChosenBar
        chosen={chosen}
        noun={noun}
        image={kind === "IMAGE"}
        onDescribe={setDescribing}
        onUse={onPick}
      />
      {describing ? (
        <DescribeDialog
          media={describing}
          onSaved={(alt) => {
            library.describe(describing.id, alt);
            setChosen((media) =>
              media?.url === describing.url ? { ...media, alt } : media,
            );
          }}
          onClose={() => {
            setDescribing(null);
          }}
        />
      ) : null}
    </>
  );
}

/**
 * Lets the person choose one library file: `await pick("IMAGE")` gives it, or
 * null when they close the window. `address` also takes a picture from the web.
 * Render `picker` anywhere in the component.
 */
export function useMediaPicker() {
  const [asked, setAsked] = useState<{
    kind: MediaKind;
    address: boolean;
  } | null>(null);
  const answer = useRef<((media: ChosenMedia | null) => void) | null>(null);

  const finish = (media: ChosenMedia | null) => {
    answer.current?.(media);
    answer.current = null;
    setAsked(null);
  };
  const pick = useCallback(
    (kind: MediaKind, { address = false } = {}) =>
      new Promise<ChosenMedia | null>((resolve) => {
        answer.current?.(null);
        answer.current = resolve;
        setAsked({ kind, address });
      }),
    [],
  );

  return {
    pick,
    // Outside the form it is opened from, so Enter in the search can't submit that form.
    picker: asked
      ? createPortal(
          <Dialog
            open
            size="lg"
            // One height, so it doesn't jump while searching; only the list scrolls.
            panelClassName="h-[min(52rem,calc(100dvh-2rem))]"
            bodyClassName="flex flex-col gap-4"
            title={`Choose ${article(KIND_LABELS[asked.kind].toLowerCase())}`}
            onOpenChange={(open) => {
              if (!open) finish(null);
            }}
          >
            <PickerBody {...asked} onPick={finish} />
          </Dialog>,
          document.body,
        )
      : null,
  };
}
