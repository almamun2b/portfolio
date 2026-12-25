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
import { fingerprintOf } from "./fingerprint";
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

async function prepare(
  original: File,
  { kinds, keepOriginal = false }: SendOptions,
) {
  const { file, ...details } = await prepareFile(original, keepOriginal);
  const problem = checkMediaFile(file, kinds);
  if (problem) throw new Error(problem);
  const fingerprint = await fingerprintOf(original, file);
  return { file, details: { ...details, fingerprint } };
}

async function store(
  { file, details }: Awaited<ReturnType<typeof prepare>>,
  { visibility = "PUBLIC", signal, onProgress }: SendOptions,
  reuse: string | null,
): Promise<{ existing: MediaDTO } | { stored: SaveUploadInput }> {
  const answer = valueOf(
    await prepareUploadAction(null, {
      name: file.name,
      size: file.size,
      visibility,
      reuse,
    }),
  );
  if ("existing" in answer) return answer;
  const { target } = answer;
  signal?.throwIfAborted();
  await transfer(target, file, {
    ...(signal ? { signal } : {}),
    ...(onProgress ? { onProgress } : {}),
  });
  return {
    stored: {
      pathname: target.pathname,
      driver: target.driver,
      name: file.name,
      ...details,
    },
  };
}

async function save(
  prepared: Awaited<ReturnType<typeof prepare>>,
  options: SendOptions,
  reuse: string | null = null,
): Promise<MediaDTO> {
  const answer = await store(prepared, options, reuse);
  return "existing" in answer
    ? answer.existing
    : valueOf(await saveUploadAction(null, answer.stored));
}

/** Puts one file into the media library, as a new one every time. Rejects with a message made for the user. */
export async function sendFile(
  original: File,
  options: SendOptions = {},
): Promise<MediaDTO> {
  return save(await prepare(original, options), options);
}

const onTheirWay = new Map<string, Promise<MediaDTO>>();

/**
 * For the editor: a file the library has already is used again, so pasting a
 * post in both languages stores its pictures once. The same picture twice in
 * one paste shares one upload.
 */
export async function sendFileOnce(
  original: File,
  options: SendOptions = {},
): Promise<MediaDTO> {
  const prepared = await prepare(original, options);
  const { fingerprint } = prepared.details;
  if (!fingerprint) return save(prepared, options);
  const running = onTheirWay.get(fingerprint);
  if (running) return running;
  const sending = save(prepared, options, fingerprint).finally(() => {
    onTheirWay.delete(fingerprint);
  });
  onTheirWay.set(fingerprint, sending);
  return sending;
}

/** Sends a file that will take the place of another. Saving that one (updateMediaAction) puts it there. */
export async function sendReplacement(
  original: File,
  options: SendOptions,
): Promise<SaveUploadInput> {
  const answer = await store(await prepare(original, options), options, null);
  if ("existing" in answer) throw new Error("The upload failed. Try again.");
  return answer.stored;
}
