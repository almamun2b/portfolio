"use client";

import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { sendFile } from "@/components/media/send-file";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { LoadingBar } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast-store";
import { acceptFor } from "@/lib/media/rules";
import { setPrivateImageAction } from "@/server/modules/account/account.actions";

/** A picture only a signed-in admin can open, to see that private files work. Not the avatar. */
export function PrivateImageCard({
  name,
  email,
  url,
}: {
  name: string | null;
  email: string;
  url: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null;

  const upload = async (file: File) => {
    setError(null);
    setProgress(0);
    try {
      const { id } = await sendFile(file, {
        kinds: ["IMAGE"],
        visibility: "PRIVATE",
        onProgress: setProgress,
      });
      const result = await setPrivateImageAction(null, { id });
      if (result.ok) toast.success("Private image saved");
      else setError(result.error);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The upload failed.");
    }
    setProgress(null);
  };

  return (
    <Card>
      <CardContent className="flex items-center gap-4 pt-6 sm:pt-7">
        <button
          type="button"
          aria-label={
            url ? "Change the private image" : "Upload a private image"
          }
          aria-describedby="private-image-hint"
          aria-disabled={busy}
          className="group relative shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring aria-disabled:cursor-progress"
          onClick={() => {
            if (!busy) input.current?.click();
          }}
        >
          <Avatar name={name} email={email} size="lg" src={url} />
          <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border border-border-strong bg-card-solid text-primary-strong transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <Camera aria-hidden="true" className="size-3.5" />
          </span>
        </button>
        <input
          ref={input}
          type="file"
          hidden
          accept={acceptFor(["IMAGE"])}
          aria-label="Private image file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Lets the same file be chosen again.
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Private image (test)</h2>
          <p id="private-image-hint" className="text-sm text-muted-foreground">
            Only a signed-in admin can open it.{" "}
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-primary-strong underline underline-offset-4"
              >
                Open its address
              </a>
            ) : (
              "Click the circle to upload one."
            )}
          </p>
          {busy ? (
            <LoadingBar
              label="Uploading the private image"
              value={progress}
              size="sm"
              className="mt-2"
            />
          ) : null}
          {error ? (
            <p role="alert" className="mt-1 text-sm font-medium text-error">
              {error}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
