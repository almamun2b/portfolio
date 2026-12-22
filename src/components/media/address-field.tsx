"use client";

import { Link2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InputGroup } from "@/components/ui/input-group";
import type { ChosenMedia } from "./chosen-image";

const ADDRESS = /^(?:https:\/\/|\/(?!\/))\S+$/;
const PRIVATE = /^\/api\/media\/files\/[a-z]+\/private\//;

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
  onFound,
}: {
  onFound: (media: ChosenMedia) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const find = async () => {
    const url = text.trim();
    if (!ADDRESS.test(url)) {
      setError(
        "Use an address that starts with https://, or a path like /me.jpg.",
      );
      return;
    }
    if (PRIVATE.test(url)) {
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
        className="-mt-2 self-center"
        onClick={() => {
          setOpen(true);
        }}
      >
        <Link2 aria-hidden="true" /> Use a web address instead
      </Button>
    );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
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
            setText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") void find();
          }}
        />
        <Button
          variant="secondary"
          loading={loading}
          onClick={() => void find()}
        >
          Show it
        </Button>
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
