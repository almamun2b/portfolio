"use client";

import { Images, X } from "lucide-react";
import { useState } from "react";
import { TextField } from "@/components/forms/form-fields";
import { useMediaPicker } from "@/components/media/media-picker";
import { Button } from "@/components/ui/button";

const SHOWABLE = /^(?:https:\/\/|\/(?!\/))\S+$/;

/** Cover picture of a post: from the media library, or any address. */
export function CoverField({
  url: savedUrl,
  alt: savedAlt,
}: {
  url: string;
  alt: string;
}) {
  const [url, setUrl] = useState(savedUrl);
  const [alt, setAlt] = useState(savedAlt);
  const { pick, picker } = useMediaPicker();

  const choose = async () => {
    const media = await pick("IMAGE");
    if (!media) return;
    setUrl(media.url);
    // Don't replace words the author wrote.
    setAlt((current) => current || (media.alt ?? ""));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        {SHOWABLE.test(url) ? (
          // eslint-disable-next-line @next/next/no-img-element -- a preview of any address, before it is saved
          <img
            src={url}
            alt=""
            className="aspect-video w-44 rounded-2xl border border-border-strong bg-muted object-cover"
          />
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => void choose()}>
            <Images aria-hidden="true" />
            {url ? "Change cover image" : "Choose cover image"}
          </Button>
          {url ? (
            <Button
              variant="ghost"
              onClick={() => {
                setUrl("");
                setAlt("");
              }}
            >
              <X aria-hidden="true" /> Remove cover
            </Button>
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField
          name="coverUrl"
          label="Cover image URL (optional)"
          hint="Filled in for you, or type an https:// address or a path under /public. Without one, the post gets a designed cover."
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
          }}
        />
        <TextField
          name="coverAlt"
          label="Cover image description"
          hint="Required when there is a cover image."
          value={alt}
          onChange={(event) => {
            setAlt(event.target.value);
          }}
        />
      </div>
      {picker}
    </div>
  );
}
