import "server-only";
import { v2 as cloudinary, type UploadApiOptions } from "cloudinary";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { parseKey } from "@/lib/media/pathname";
import { LINK_LIFETIME_MS, type MediaStorage } from "./types";

// Every file is stored as "authenticated": Cloudinary's own addresses refuse
// it, so /media/… is the only way in, as with the other stores.
const type = "authenticated";

const ROOT_FOLDER = "portfolio";

const RESOURCE_TYPES = ["image", "video", "raw"] as const;

/**
 * How Cloudinary names a file. Pictures and players (sound counts as video)
 * keep their extension apart from the name; any other file has it in the name.
 */
export function assetOf(key: string): {
  resource_type: (typeof RESOURCE_TYPES)[number];
  public_id: string;
  /** Empty for a raw file. */
  format: string;
} {
  const rule = parseKey(key)?.rule;
  if (!rule) throw new Error("Not a media key.");
  if (rule.kind === "DOCUMENT")
    return { resource_type: "raw", public_id: key, format: "" };
  return {
    resource_type: rule.kind === "IMAGE" ? "image" : "video",
    public_id: key.slice(0, -(rule.extension.length + 1)),
    format: rule.extension,
  };
}

/**
 * The folder the console shows it in: `portfolio/<public|private>/<year>/<month>`,
 * for every site that shares the account (the name keeps the environment, which
 * is what keeps their files apart). Accounts with "dynamic folders" don't make
 * folders out of the name, so it is said separately; others ignore it. An
 * upload goes straight to its final folder, as renaming doesn't move it.
 */
export function folderOf(key: string): string {
  const media = parseKey(key);
  if (!media) throw new Error("Not a media key.");
  const { prefix, finalKey } = media;
  const path = prefix ? finalKey.slice(prefix.length + 1) : finalKey;
  return `${ROOT_FOLDER}/${path.slice(0, path.lastIndexOf("/"))}`;
}

/** `cloudinary://<key>:<secret>@<cloud name>`, as the console shows it. */
export function parseCloudinaryUrl(url: string) {
  const { username, password, hostname } = new URL(url);
  return {
    cloud_name: hostname,
    api_key: decodeURIComponent(username),
    api_secret: decodeURIComponent(password),
  };
}

const seconds = (ms: number) => Math.floor(ms / 1000);

class CloudinaryError extends Error {
  constructor(
    message: string,
    readonly status: number | undefined,
  ) {
    super(`Cloudinary: ${message}`);
    this.name = "CloudinaryError";
  }
}

/**
 * The SDK rejects with plain objects that also carry the request. Only the
 * message and the status go on, so nothing secret reaches a log.
 */
async function call<T>(work: Promise<unknown>): Promise<T> {
  try {
    return (await work) as T;
  } catch (reason) {
    const outer = reason as { error?: unknown } | null;
    const { message, http_code } = (outer?.error ?? outer ?? {}) as {
      message?: string;
      http_code?: number;
    };
    throw new CloudinaryError(message ?? "The request failed.", http_code);
  }
}

const isMissing = (error: unknown) =>
  error instanceof CloudinaryError && error.status === 404;

interface Resource {
  public_id: string;
  bytes: number;
  created_at: string;
}

export function cloudinaryStorage(url: string): MediaStorage {
  const account = parseCloudinaryUrl(url);
  cloudinary.config({ ...account, secure: true, hide_sensitive: true });

  const link = (key: string) => {
    const { public_id, resource_type, format } = assetOf(key);
    return cloudinary.utils.private_download_url(public_id, format, {
      resource_type,
      type,
      expires_at: seconds(Date.now() + LINK_LIFETIME_MS),
    });
  };

  return {
    uploadRequest: (key) => {
      const { public_id, resource_type, format } = assetOf(key);
      // Signed for this one name and format, and for an hour. Cloudinary has
      // no size to sign: the server checks it before the file leaves tmp/.
      const params = {
        ...(format ? { allowed_formats: format } : {}),
        asset_folder: folderOf(key),
        overwrite: "false",
        public_id,
        timestamp: String(seconds(Date.now())),
        type,
      };
      return Promise.resolve({
        method: "POST",
        url: `https://api.cloudinary.com/v1_1/${account.cloud_name}/${resource_type}/upload`,
        fields: {
          ...params,
          api_key: account.api_key,
          signature: cloudinary.utils.api_sign_request(
            params,
            account.api_secret,
          ),
        },
      });
    },
    stat: async (key) => {
      const { public_id, resource_type } = assetOf(key);
      try {
        const { bytes } = await call<Resource>(
          cloudinary.api.resource(public_id, { resource_type, type }),
        );
        return bytes;
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },
    read: async (key) => {
      const response = await fetch(link(key), { cache: "no-store" });
      if (response.status === 404) return null;
      if (!response.ok || !response.body)
        throw new CloudinaryError(
          response.headers.get("x-cld-error") ?? "The file can't be read.",
          response.status,
        );
      return response.body;
    },
    move: async (from, to) => {
      const { resource_type, public_id } = assetOf(from);
      await call(
        cloudinary.uploader.rename(public_id, assetOf(to).public_id, {
          resource_type,
          type,
          to_type: type,
          overwrite: false,
        }),
      );
    },
    remove: async (key) => {
      const { public_id, resource_type } = assetOf(key);
      // Answers "not found", not an error, when the file is gone already.
      await call(
        cloudinary.uploader.destroy(public_id, {
          resource_type,
          type,
          invalidate: true,
        }),
      );
    },
    write: async (key, body) => {
      const { public_id, resource_type } = assetOf(key);
      const options: UploadApiOptions = {
        asset_folder: folderOf(key),
        public_id,
        resource_type,
        type,
        overwrite: true,
      };
      await new Promise<void>((resolve, reject) => {
        const upload = cloudinary.uploader.upload_stream(options, (error) => {
          if (error)
            reject(new CloudinaryError(error.message, error.http_code));
          else resolve();
        });
        pipeline(
          Readable.fromWeb(body as NodeReadableStream<Uint8Array>),
          upload,
        ).catch(reject);
      });
    },
    temporaryUrl: (key) => Promise.resolve(link(key)),
    sweepTemporary: async (prefix, olderThan) => {
      for (const resource_type of RESOURCE_TYPES) {
        const { resources } = await call<{ resources: Resource[] }>(
          cloudinary.api.resources({
            resource_type,
            type,
            prefix: `${prefix ? `${prefix}/` : ""}tmp/`,
            max_results: 100,
          }),
        );
        const old = resources
          .filter(({ created_at }) => new Date(created_at) < olderThan)
          .map(({ public_id }) => public_id);
        if (old.length)
          await call(
            cloudinary.api.delete_resources(old, { resource_type, type }),
          );
      }
    },
  };
}
