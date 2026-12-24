"use client";

import { Upload } from "lucide-react";
import { useState } from "react";
import { MediaUploader } from "@/components/media/media-uploader";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function UploadDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        <Upload aria-hidden="true" /> Upload files
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Upload files"
        description="Closing this window stops uploads that are still running."
        // Held at the top, so what an upload adds below doesn't move the rest.
        className="mt-4 w-[min(100%-2rem,42rem)] sm:mt-[8dvh] sm:max-h-[84dvh]"
        bodyClassName="[scrollbar-gutter:stable]"
      >
        {open ? <MediaUploader /> : null}
      </Dialog>
    </>
  );
}
