import type { Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";

import type { PickedMedia, UploadMedia, UploadWaiting } from "./nodes";
import { kindOf } from "./paste";
import { fromAddress, type WaitingFiles } from "./waiting-files";

const AT_ONCE = 3;
const MEDIA = ["mediaImage", "mediaVideo", "audioFile"];
const LOST = "The file is no longer there. Paste it again.";

type Attrs = Record<string, string>;
const text = (node: Node, name: string) => String(node.attrs[name] ?? "");

/** Longest wait for a picture before it is shown all the same, in ms. */
const PATIENCE = 5000;

/**
 * Loads a picture before the text shows it under this address. Until a new
 * address has loaded a picture is 0 high, and everything under it jumps.
 */
const loaded = (src: string) =>
  new Promise<void>((done) => {
    const image = new Image();
    const stop = setTimeout(done, PATIENCE);
    image.onload = image.onerror = () => {
      clearTimeout(stop);
      done();
    };
    image.src = src;
  });

const inLibrary = ({ id, src }: PickedMedia): Attrs => ({
  ...{ pending: "", source: "", name: "", progress: "", failed: "" },
  mediaId: id,
  src,
});

/** The blocks of an editor whose file is not in the media library yet. */
export function waitingMedia(
  editor: Editor,
  files: WaitingFiles,
  upload: UploadMedia,
) {
  const loading = new Map<string, Promise<void>>();

  /** Changes every waiting block that `change` has something for, in one step that undo skips. */
  const patch = (change: (id: string, node: Node) => Attrs | null) => {
    if (editor.isDestroyed) return;
    const { tr } = editor.state;
    editor.state.doc.descendants((node, pos) => {
      const id = MEDIA.includes(node.type.name) ? text(node, "pending") : "";
      if (!id) return;
      for (const [name, value] of Object.entries(change(id, node) ?? {}))
        if (name in node.attrs && node.attrs[name] !== value)
          tr.setNodeAttribute(pos, name, value);
    });
    if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false));
  };
  const patchOne = (id: string, attrs: Attrs) => {
    patch((other) => (other === id ? attrs : null));
  };

  /** Fetches a picture that was pasted with the text of another page. */
  const load = (id: string, source: string, name: string) => {
    const job = fromAddress(source, name)
      .then(
        async (file) => {
          const src = files.add(id, file);
          await loaded(src);
          return { src, source: "" };
        },
        () => ({ failed: "It cannot be fetched from here." }),
      )
      .then((attrs) => {
        loading.delete(id);
        patchOne(id, attrs);
      });
    loading.set(id, job);
  };

  /** Brings the blocks in line with their files, however they got here: pasted, undone, or back from another page. */
  const scan = () => {
    patch((id, node) => {
      const media = files.stored(id);
      if (media) return inLibrary(media);
      const file = files.get(id);
      if (file) return { src: file.url, source: "" };
      if (text(node, "failed") || loading.has(id)) return null;
      const source = text(node, "source");
      if (!source) return { failed: LOST };
      load(id, source, text(node, "name") || text(node, "alt"));
      return null;
    });
  };

  const send = async (id: string) => {
    const waiting = files.get(id);
    if (!waiting) return;
    const result = await upload(
      waiting.file,
      kindOf(waiting.file),
      (percent) => {
        patchOne(id, { progress: String(percent) });
      },
    );
    if (!result.ok) {
      patchOne(id, { failed: result.error, progress: "" });
      return;
    }
    if (kindOf(waiting.file) === "IMAGE") await loaded(result.media.src);
    files.keep(id, result.media);
    patchOne(id, inLibrary(result.media));
  };

  const waitingIds = () => {
    const ids = new Map<string, string>();
    patch((id, node) => {
      ids.set(id, text(node, "failed"));
      return null;
    });
    return ids;
  };

  /** Sends what is still in the text, a few at a time, and gives the text with the addresses of the library. */
  const uploadAll: UploadWaiting = async () => {
    await Promise.all(loading.values());
    // A block copied here from the other language may have been sent with that one.
    scan();
    const tried = new Set<string>();
    for (;;) {
      // Again until nothing is left: something can be pasted meanwhile.
      const queue = [...waitingIds().keys()].filter((id) => !tried.has(id));
      if (!queue.length) break;
      patch((id) =>
        queue.includes(id) && files.get(id)
          ? { progress: "0", failed: "" }
          : null,
      );
      const work = async () => {
        for (let id = queue.shift(); id; id = queue.shift()) {
          tried.add(id);
          await send(id);
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, work));
    }
    if (editor.isDestroyed) return { ok: false, error: "The page was left." };
    const [reason, ...more] = waitingIds().values();
    if (reason !== undefined)
      return {
        ok: false,
        error: `${more.length ? `${String(more.length + 1)} files in the text` : "A file in the text"} could not be added, so nothing was saved: ${reason || LOST} Save to try again, or remove it from the text.`,
      };
    return { ok: true, html: editor.isEmpty ? "" : editor.getHTML() };
  };

  return { scan, uploadAll };
}
