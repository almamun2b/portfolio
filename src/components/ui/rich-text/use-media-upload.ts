import type { Editor } from "@tiptap/core";
import { useEffect } from "react";

import { toast } from "@/components/ui/toast";
import type { ImportImage, UploadMedia, UploadResult } from "./nodes";
import { kindOf, pendingFiles } from "./paste";

const AT_ONCE = 3;
const MEDIA = ["mediaImage", "mediaVideo"];

interface Job {
  id: string;
  source: string;
  alt: string;
  /** What the file will be called, without an extension. */
  name: string;
}

/** Changes the attributes of the placeholder that carries `id`, if it is still in the document. */
function patch(editor: Editor, id: string, attrs: Record<string, string>) {
  let found = false;
  editor.state.doc.descendants((node, pos) => {
    if (found || !MEDIA.includes(node.type.name) || node.attrs.pending !== id)
      return;
    found = true;
    const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      ...attrs,
    });
    editor.view.dispatch(tr.setMeta("addToHistory", false));
  });
  return found;
}

const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** A `data:` address decoded in place, so it never depends on what the page may fetch. */
function fromDataUri(source: string, name: string) {
  const match = /^data:([^;,]*)((?:;[^;,]*)*),(.*)$/s.exec(source);
  if (!match) throw new Error("bad data address");
  const [, type = "image/png", flags = "", body = ""] = match;
  const text = flags.includes(";base64")
    ? atob(body)
    : decodeURIComponent(body);
  const bytes = Uint8Array.from(text, (ch) => ch.charCodeAt(0));
  return new File([bytes], `${name}.${EXTENSION[type] ?? "png"}`, { type });
}

const asFile = async (source: string, name: string) => {
  if (source.startsWith("data:")) return fromDataUri(source, name);
  const blob = await (await fetch(source)).blob();
  return new File([blob], `${name}.${EXTENSION[blob.type] ?? "png"}`, {
    type: blob.type,
  });
};

/** Gets the bytes of a placeholder: the pasted file, an inline picture, or one fetched from its address. */
async function resolve(
  job: Job,
  send: (file: File) => Promise<UploadResult>,
  remote?: ImportImage,
) {
  const file = pendingFiles.get(job.id);
  if (file) return send(file);
  if (!/^https?:/i.test(job.source))
    return send(await asFile(job.source, job.name));
  try {
    // Straight from the browser when the other site allows it; otherwise the server fetches it.
    return await send(await asFile(job.source, job.name));
  } catch {
    if (!remote)
      return { ok: false, error: "It cannot be fetched from here." } as const;
    return remote(job.source);
  }
}

/**
 * Turns placeholders (pasted or dropped pictures) into real media blocks. Any placeholder in the document that is
 * not being worked on yet is picked up, so it does not matter how it got there.
 */
export function useMediaUpload(
  editor: Editor,
  upload?: UploadMedia,
  importImage?: ImportImage,
) {
  useEffect(() => {
    if (!upload) return;
    const started = new Set<string>();
    const queue: Job[] = [];
    let running = 0;
    let done = 0;
    let failed = 0;

    const finish = (job: Job, result: UploadResult) => {
      started.delete(job.id);
      if (result.ok) {
        pendingFiles.delete(job.id);
        done += 1;
        const { id, src, alt } = result.media;
        patch(editor, job.id, {
          pending: "",
          source: "",
          name: "",
          progress: "",
          failed: "",
          mediaId: id,
          src,
          alt: job.alt || alt,
        });
      } else {
        failed += 1;
        patch(editor, job.id, { failed: result.error, progress: "" });
      }
    };

    const next = () => {
      while (running < AT_ONCE && queue.length) {
        const job = queue.shift();
        if (!job) break;
        running += 1;
        const file = pendingFiles.get(job.id);
        const send = (f: File) =>
          upload(f, kindOf(f), (p) =>
            patch(editor, job.id, { progress: String(p) }),
          );
        void resolve(job, send, importImage)
          .catch((): UploadResult => ({
            ok: false,
            error: file ? "The upload failed." : "It cannot be fetched.",
          }))
          .then((result) => {
            finish(job, result);
          })
          .finally(() => {
            running -= 1;
            if (!running && !queue.length) summary();
            next();
          });
      }
    };

    const summary = () => {
      if (failed) toast.info(`${done} added, ${failed} could not be imported`);
      else if (done > 1) toast.success(`${done} images added`);
      done = failed = 0;
    };

    const scan = () => {
      editor.state.doc.descendants((node) => {
        const id = String(node.attrs.pending ?? "");
        if (
          !MEDIA.includes(node.type.name) ||
          !id ||
          node.attrs.failed ||
          started.has(id)
        )
          return;
        started.add(id);
        const alt = String(node.attrs.alt ?? "");
        const own = String(node.attrs.name ?? "").replace(/\.[^.]+$/, "");
        queue.push({
          id,
          source: String(node.attrs.source ?? ""),
          alt,
          name: own || alt || "image",
        });
      });
      next();
    };

    scan();
    editor.on("update", scan);
    return () => void editor.off("update", scan);
  }, [editor, upload, importImage]);
}
