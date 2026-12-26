import type { Editor } from "@tiptap/core";
import { useEffect, type RefObject } from "react";

import type { UploadMedia, UploadWaiting } from "./nodes";
import type { WaitingFiles } from "./waiting-files";
import { waitingMedia } from "./waiting-media";

/**
 * Shows pasted and dropped files from this browser tab, and gives the form a
 * way to send them when it is saved. Leaving the page ends their addresses.
 */
export function useWaitingMedia(
  editor: Editor,
  files: WaitingFiles,
  upload: UploadMedia | undefined,
  uploadRef: RefObject<UploadWaiting | null> | undefined,
) {
  useEffect(() => {
    if (!upload) return;
    files.open();
    const { scan, uploadAll } = waitingMedia(editor, files, upload);
    scan();
    editor.on("update", scan);
    if (uploadRef) uploadRef.current = uploadAll;
    return () => {
      editor.off("update", scan);
      if (uploadRef) uploadRef.current = null;
      files.close();
    };
  }, [editor, files, upload, uploadRef]);
}
