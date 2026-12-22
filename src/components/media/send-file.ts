import type { MediaDTO } from "@/lib/dto";
import type { ActionResult } from "@/lib/action-result";
import {
  checkMediaFile,
  type MediaKind,
  type MediaVisibility,
} from "@/lib/media/rules";
import {
  prepareUploadAction,
  saveUploadAction,
} from "@/server/modules/media/media.actions";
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

/** Above this the file goes up in parts, which survive a short break in the connection. */
const PARTS_FROM = 20_000_000;

function valueOf<T>(result: ActionResult<T>): T {
  if (result.ok) return result.data;
  throw new Error(
    Object.values(result.fieldErrors ?? {}).flat()[0] ?? result.error,
  );
}

/** PUT with progress, which `fetch` can't report. */
function putLocal(
  url: string,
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
      else fail();
    };
    request.onerror = fail;
    request.onabort = fail;
    signal?.addEventListener("abort", () => {
      request.abort();
    });
    request.open("PUT", url);
    request.send(file);
  });
}

/** Puts one file into the media library. Rejects with a message made for the user. */
export async function sendFile(
  original: File,
  {
    kinds,
    keepOriginal = false,
    visibility = "PUBLIC",
    signal,
    onProgress,
  }: SendOptions = {},
): Promise<MediaDTO> {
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
  if (target.driver === "local")
    await putLocal(target.url, file, {
      ...(signal ? { signal } : {}),
      ...(onProgress ? { onProgress } : {}),
    });
  else {
    const { put } = await import("@vercel/blob/client");
    await put(target.pathname, file, {
      access: target.access,
      token: target.token,
      contentType: target.mimeType,
      multipart: file.size > PARTS_FROM,
      ...(signal ? { abortSignal: signal } : {}),
      onUploadProgress: ({ percentage }) => {
        onProgress?.(percentage);
      },
    });
  }
  return valueOf(
    await saveUploadAction(null, {
      pathname: target.pathname,
      name: file.name,
      ...details,
    }),
  );
}
