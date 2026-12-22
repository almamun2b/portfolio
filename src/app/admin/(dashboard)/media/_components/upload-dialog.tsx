"use client";

import { Upload } from "lucide-react";
import { useState } from "react";
import { MediaUploader } from "@/components/media/media-uploader";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function UploadDialog({ privateReady }: { privateReady: boolean }) {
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
      >
        {open ? <MediaUploader privateReady={privateReady} /> : null}
      </Dialog>
    </>
  );
}
