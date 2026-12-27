"use client";

import { ALT_LABEL } from "@/lib/alt-text";
import { Images, X } from "lucide-react";
import { useState } from "react";
import { TextField, useFieldWiring } from "@/components/forms/form-fields";
import { EmptyImage, ImagePreview } from "@/components/forms/image-preview";
import { useMediaPicker } from "@/components/media/media-picker";
import { Button } from "@/components/ui/button";
import { Lightbox } from "@/components/ui/lightbox";

/** Cover picture of a post, shown as it is: uploaded, from the library, or from a web address. */
export function CoverField({
  url: savedUrl,
  alt: savedAlt,
}: {
  url: string;
  alt: string;
}) {
  const [url, setUrl] = useState(savedUrl);
  const [alt, setAlt] = useState(savedAlt);
  const [viewing, setViewing] = useState(false);
  const { error } = useFieldWiring("coverUrl", undefined);
  const { pick, picker } = useMediaPicker();

  const choose = async () => {
    const media = await pick("IMAGE", { address: true });
    if (!media) return;
    setUrl(media.url);
    // The old words described another picture.
    setAlt(media.alt ?? "");
  };

  return (
    <fieldset data-field="coverUrl" className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">
        Cover image (optional)
      </legend>
      <input type="hidden" name="coverUrl" value={url} />
      {url ? (
        <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
          <ImagePreview
            src={url}
            label="cover image"
            className="aspect-video"
            onOpen={() => {
              setViewing(true);
            }}
          />
          <div className="flex flex-col gap-4">
            <TextField
              name="coverAlt"
              label={ALT_LABEL}
              hint="Say what the picture shows. Screen readers read it aloud."
              value={alt}
              required
              onChange={(event) => {
                setAlt(event.target.value);
              }}
            />
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => void choose()}>
                <Images aria-hidden="true" /> Change cover image
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setUrl("");
                  setAlt("");
                }}
              >
                <X aria-hidden="true" /> Remove cover
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <input type="hidden" name="coverAlt" value="" />
          <EmptyImage
            title="Choose cover image"
            hint="Upload one or pick it from the library. Without one, the post gets a designed cover."
            className="min-h-40"
            onChoose={() => void choose()}
          />
        </>
      )}
      {error ? <p className="text-sm text-error">{error}</p> : null}
      <Lightbox
        open={viewing}
        onOpenChange={setViewing}
        title="Cover image"
        index={0}
        onIndexChange={() => undefined}
        images={
          url
            ? [{ src: url, alt, width: 1600, height: 900, unoptimized: true }]
            : []
        }
      />
      {picker}
    </fieldset>
  );
}
