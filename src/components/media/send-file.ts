import type { MediaDTO } from "@/lib/dto";
import type { ActionResult } from "@/lib/action-result";
import {
  checkMediaFile,
  type MediaKind,
  type MediaVisibility,
} from "@/lib/media/rules";
import type { SaveUploadInput } from "@/lib/schemas/media";
import {
  prepareUploadAction,
  saveUploadAction,
} from "@/server/modules/media/media.actions";
import type { UploadTarget } from "@/server/modules/media/media.upload";
import { prepareFile } from "./prepare-file";

interface SendOptions {
  kinds?: readonly MediaKind[];
  /** Send the exact file: full size, with any location it carries. */
  keepOriginal?: boolean;
  /** Who may open the file; anyone with the link unless said otherwise. */
  visibility?: MediaVisibility;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}

function valueOf<T>(result: ActionResult<T>): T {
  if (result.ok) return result.data;
  throw new Error(
    Object.values(result.fieldErrors ?? {}).flat()[0] ?? result.error,
  );
}

/** Why a store refused the file. Each answers `{ error: { message } }`, and this site `{ message }`. */
function reasonOf(answer: string): string {
  try {
    const { error, message } = JSON.parse(answer) as {
      error?: { message?: string };
      message?: string;
    };
    const reason = error?.message ?? message;
    if (reason) return `The upload was refused: ${reason}`;
  } catch {
    // Not JSON, so there is nothing to show.
  }
  return "The upload failed. Try again.";
}

/** Sends the file to the store with progress, which `fetch` can't report. */
function transfer(
  { url, method, fields }: UploadTarget,
  file: File,
  { signal, onProgress }: Pick<SendOptions, "signal" | "onProgress">,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = () => {
      reject(new Error("The upload failed. Check the connection and retry."));
    };
    request.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress?.((event.loaded / event.total) * 100);
    };
    request.onload = () => {
      if (request.status < 300) resolve();
      else reject(new Error(reasonOf(request.responseText)));
    };
    request.onerror = fail;
    request.onabort = fail;
    signal?.addEventListener("abort", () => {
      request.abort();
    });
    let body: File | FormData = file;
    if (fields) {
      body = new FormData();
      for (const [name, value] of Object.entries(fields))
        body.append(name, value);
      body.append("file", file);
    }
    request.open(method, url);
    request.send(body);
  });
}

/** Gets a file ready, sends it to the store and says what arrived there. */
async function send(
  original: File,
  options: SendOptions,
): Promise<SaveUploadInput> {
  const { kinds, keepOriginal = false, visibility = "PUBLIC" } = options;
  const { signal } = options;
  const { file, ...details } = await prepareFile(original, keepOriginal);
  const problem = checkMediaFile(file, kinds);
  if (problem) throw new Error(problem);
  const target = valueOf(
    await prepareUploadAction(null, {
      name: file.name,
      size: file.size,
      visibility,
    }),
  );
  signal?.throwIfAborted();
  await transfer(target, file, options);
  return {
    pathname: target.pathname,
    driver: target.driver,
    name: file.name,
    ...details,
  };
}

/** Puts one file into the media library, as a new one every time. Rejects with a message made for the user. */
export async function sendFile(
  original: File,
  options: SendOptions = {},
): Promise<MediaDTO> {
  return valueOf(await saveUploadAction(null, await send(original, options)));
}

/** Sends a file that will take the place of another. replaceMediaAction puts it there. */
export const sendReplacement = send;
