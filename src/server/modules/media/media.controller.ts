import "server-only";
import type { NextRequest } from "next/server";
import { readFile as readFromDisk } from "node:fs/promises";
import nodePath from "node:path";
import { z } from "zod";
import type { UpdatedMediaDTO } from "@/lib/dto";
import { MEDIA_ROUTE, mediaUrl, parseKey } from "@/lib/media/pathname";
import {
  mediaBodySchema,
  mediaIdSchema,
  mediaListParamsSchema,
} from "@/lib/schemas/media";
import { AppError } from "@/server/core/errors/app-error";
import { apiRoute } from "@/server/core/http/route";
import { logger } from "@/server/core/logger";
import {
  openDisk,
  openStorage,
  prefixOf,
  problemOf,
  type MediaStorage,
} from "@/server/core/storage";
import { getResumeSource } from "@/server/modules/content/profile.service";
import { getStaff } from "@/server/modules/auth/auth.guard";
import { movedTo } from "./media.addresses";
import { mediaTags } from "./media.constants";
import { deleteMedia } from "./media.delete";
import { findFile, getMediaById, listMedia } from "./media.service";
import { updateMedia } from "./media.update";

export const listMediaRoute = apiRoute(
  { name: "media.list", auth: "admin", query: mediaListParamsSchema },
  ({ query }) => listMedia(query),
);

export const getMediaRoute = apiRoute(
  { name: "media.get", auth: "admin", params: mediaIdSchema },
  async ({ params }) => {
    const media = await getMediaById(params.id);
    if (!media) throw AppError.notFound("That file no longer exists.");
    return media;
  },
);

export const updateMediaRoute = apiRoute(
  {
    name: "media.update",
    auth: "admin",
    params: mediaIdSchema,
    body: mediaBodySchema,
    message: "File details updated.",
    tags: ({ params }, media: UpdatedMediaDTO) =>
      mediaTags.update(params, media),
  },
  ({ params, body }) => updateMedia({ id: params.id, ...body }),
);

export const deleteMediaRoute = apiRoute(
  {
    name: "media.delete",
    auth: "admin",
    params: mediaIdSchema,
    message: "File deleted.",
    tags: ({ params }) => mediaTags.remove(params),
  },
  async ({ params }) => {
    await deleteMedia(params.id);
    return null;
  },
);

// ---- the files themselves ---------------------------------------------------

const fileParams = z.object({ path: z.array(z.string()) });

/** For the store on disk: takes the file's bytes. The library lists it only after saveUploadAction. */
export const receiveUploadRoute = apiRoute(
  { name: "media.receive", auth: "admin", params: fileParams, status: 201 },
  async ({ params, req }) => {
    const pathname = params.path.join("/");
    const key = parseKey(pathname);
    if (
      problemOf("disk") !== null ||
      !key?.temporary ||
      key.prefix !== prefixOf("disk") ||
      !req.body
    )
      throw AppError.notFound("Not found.");
    const disk = await openDisk();
    await disk.receive(pathname, req.body, key.rule.maxSize);
    return null;
  },
);

const missingFile = () =>
  new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "private, no-store" },
  });

/** `bytes=0-99`, `bytes=100-` or `bytes=-50`, cut to the file; null for a header we don't follow. */
function parseRange(header: string | null, size: number) {
  const [, first = "", last = ""] =
    /^bytes=(\d*)-(\d*)$/.exec(header ?? "") ?? [];
  if (!first && !last) return null;
  if (!first) return { from: Math.max(0, size - Number(last)), to: size - 1 };
  return {
    from: Number(first),
    to: last ? Math.min(Number(last), size - 1) : size - 1,
  };
}

/** Whether the browser says it has this version already. A CDN may have marked the tag as weak. */
const knows = (header: string | null, etag: string) =>
  (header ?? "")
    .split(",")
    .some((tag) => ["*", etag].includes(tag.trim().replace(/^W\//, "")));

/** A whole file, or the part a player asked for so it can skip through. */
async function fileResponse(
  storage: MediaStorage,
  key: string,
  range: string | null,
  headers: Record<string, string>,
): Promise<Response> {
  // Only a store on disk reads parts; the others send players past us.
  const size = storage.readRange ? await storage.stat(key) : null;
  const part = size === null ? null : parseRange(range, size);
  if (storage.readRange && size !== null && part) {
    if (part.from > part.to)
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${String(size)}` },
      });
    return new Response(storage.readRange(key, part.from, part.to), {
      status: 206,
      headers: {
        ...headers,
        "Accept-Ranges": "bytes",
        "Content-Length": String(part.to - part.from + 1),
        "Content-Range": `bytes ${String(part.from)}-${String(part.to)}/${String(size)}`,
      },
    });
  }
  const body = await storage.read(key);
  if (!body) return missingFile();
  return new Response(body, {
    headers: {
      ...headers,
      ...(size === null
        ? {}
        : { "Accept-Ranges": "bytes", "Content-Length": String(size) }),
    },
  });
}

/** For a file that was renamed or replaced. Asked again each time, as a name may go back to what it was. */
async function redirectToFile(url: string): Promise<Response> {
  const now = await movedTo(url);
  if (!now) return missingFile();
  return new Response(null, {
    status: 308,
    headers: { Location: now, "Cache-Control": "no-cache" },
  });
}

/**
 * One uploaded file, from the store its row names. A private one answers 404 to
 * anybody but a signed-in admin, so its address gives nothing away; so does
 * everything in tmp/. Video and sound go to a link that works for a few
 * minutes, which leaves big files and skipping to the store.
 */
export async function readFileRoute(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  return readFile(req, (await params).path.join("/"));
}

/** `cache` is the Cache-Control of a public file. */
async function readFile(
  req: NextRequest,
  path: string,
  // A day: long enough for a CDN to help, short enough for a deleted file to
  // disappear.
  cache = "public, max-age=86400, s-maxage=86400",
): Promise<Response> {
  const key = parseKey(path);
  if (!key || key.temporary) return missingFile();
  const isPrivate = key.visibility === "PRIVATE";
  if (isPrivate && !(await getStaff())) return missingFile();
  try {
    const file = await findFile(mediaUrl(path));
    if (!file) return await redirectToFile(mediaUrl(path));
    const { driver, pathname, etag } = file;
    const storage = await openStorage(driver);
    const { kind, mimeType } = key.rule;
    if (storage.temporaryUrl && (kind === "VIDEO" || kind === "AUDIO"))
      return new Response(null, {
        status: 307,
        headers: {
          Location: await storage.temporaryUrl(pathname),
          "Cache-Control": "private, no-store",
        },
      });
    const headers = {
      "X-Content-Type-Options": "nosniff",
      ETag: etag,
      "Cache-Control": isPrivate ? "private, no-store" : cache,
    };
    if (knows(req.headers.get("if-none-match"), etag))
      return new Response(null, { status: 304, headers });
    // The rest of a download that began with another file starts over.
    const since = req.headers.get("if-range");
    const range =
      since === null || since === etag ? req.headers.get("range") : null;
    return await fileResponse(storage, pathname, range, {
      "Content-Type": mimeType,
      ...headers,
    });
  } catch (error) {
    logger.error("media.read_failed", {
      path,
      message: error instanceof Error ? error.message : String(error),
    });
    return new Response("The file can't be read right now", {
      status: 502,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}

/** Asked again each time, so a new CV shows at once; one that is unchanged costs only the question. */
const ALWAYS_ASK = "public, max-age=0, must-revalidate";

/**
 * The CV at /resume.pdf: the file chosen in Settings, or the one that comes
 * with the site. The file is given right here, so the address stays the same.
 */
export async function readResumeRoute(req: NextRequest): Promise<Response> {
  const source = await getResumeSource();
  const folder = `${MEDIA_ROUTE}/`;
  if (source.startsWith(folder))
    return readFile(req, source.slice(folder.length), ALWAYS_ASK);
  const first = await readFromDisk(
    nodePath.join(process.cwd(), "src/assets/resume.pdf"),
  );
  return new Response(new Uint8Array(first), {
    headers: { "Content-Type": "application/pdf", "Cache-Control": ALWAYS_ASK },
  });
}
