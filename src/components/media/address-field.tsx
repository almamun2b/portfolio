"use client";

import { Link2, X } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { InputGroup } from "@/components/ui/input-group";
import { isPrivateMediaUrl } from "@/lib/media/pathname";
import type { ChosenMedia } from "./chosen";

const ADDRESS = /^(?:https:\/\/|\/(?!\/))\S+$/;

/** Loads the picture once, which proves the address works and tells its size. */
const load = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      reject(new Error("No picture opens at this address."));
    };
    image.src = url;
  });

/** For a picture that already lives on the web, or under /public. Folded away: uploading is the usual way. */
export function AddressField({
  open,
  onOpenChange,
  onFound,
  onCleared,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFound: (media: ChosenMedia) => void;
  /** The address changed or the field was closed: a picture it showed is no longer meant. */
  onCleared: () => void;
}) {
  const [closed, setClosed] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const change = (next: string) => {
    setText(next);
    setError(null);
    onCleared();
  };
  const find = async () => {
    const url = text.trim();
    if (!ADDRESS.test(url)) {
      setError(
        "Use an address that starts with https://, or a path like /me.jpg.",
      );
      return;
    }
    if (isPrivateMediaUrl(url)) {
      setError("This file is private, so visitors could not see it.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { naturalWidth: width, naturalHeight: height } = await load(url);
      onFound({ id: "", name: url, alt: null, url, width, height });
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "It can't be opened.",
      );
    }
    setLoading(false);
  };

  if (!open)
    return (
      <Button
        variant="link"
        size="sm"
        className="-mt-2 shrink-0 self-center"
        // Closing the field brings the focus back here.
        autoFocus={closed}
        onClick={() => {
          onOpenChange(true);
        }}
      >
        <Link2 aria-hidden="true" /> Use a web address instead
      </Button>
    );
  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        <InputGroup
          autoFocus
          type="url"
          before={<Link2 aria-hidden="true" />}
          aria-label="Web address of the picture"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "address-error" : undefined}
          placeholder="https://…"
          value={text}
          onChange={(event) => {
            change(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") void find();
          }}
        />
        <Button
          variant="secondary"
          className="flex-1 sm:flex-none"
          loading={loading}
          onClick={() => void find()}
        >
          Show it
        </Button>
        <IconButton
          variant="outline"
          label="Close the address field"
          onClick={() => {
            change("");
            onOpenChange(false);
            setClosed(true);
          }}
        >
          <X aria-hidden="true" />
        </IconButton>
      </div>
      {error ? (
        <p
          id="address-error"
          role="alert"
          className="text-sm font-medium text-error"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
