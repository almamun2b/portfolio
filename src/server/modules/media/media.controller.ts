import "server-only";
import type { HandleUploadBody } from "@vercel/blob/client";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { ownPathnameRule } from "@/lib/media/pathname";
import {
  mediaBodySchema,
  mediaIdSchema,
  mediaListParamsSchema,
} from "@/lib/schemas/media";
import { expireTags } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import { normalizeError } from "@/server/core/errors/normalize";
import { fail } from "@/server/core/http/response";
import { apiRoute } from "@/server/core/http/route";
import { newRequestId } from "@/server/core/logger";
import { localMediaDir, mediaEnvironment } from "@/server/core/storage";
import { localFileResponse, writeLocalFile } from "@/server/core/storage/local";
import { mediaTags } from "./media.constants";
import {
  deleteMedia,
  getMediaById,
  listMedia,
  updateMedia,
} from "./media.service";
import { completeUpload } from "./media.upload";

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
    tags: ({ params }) => mediaTags.update(params),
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

/**
 * Vercel Blob reports a finished upload here. It carries no session: the
 * SDK verifies the signature instead. Vercel only looks at the status.
 */
export async function uploadCompletedRoute(
  req: NextRequest,
): Promise<Response> {
  try {
    const body = (await req.json()) as HandleUploadBody;
    if (await completeUpload(body, req)) expireTags(mediaTags.create());
    return new Response(null, { status: 204 });
  } catch (error) {
    return fail(
      req,
      normalizeError(error, {
        requestId: newRequestId(),
        name: "media.uploadCompleted",
      }),
    );
  }
}

// ---- files on this computer (development and CI) ---------------------------

const localParams = z.object({ path: z.array(z.string()) });

function localFile(path: string[]) {
  const pathname = path.join("/");
  const rule = ownPathnameRule(pathname, mediaEnvironment);
  if (!localMediaDir || !rule) return null;
  return { dir: localMediaDir, pathname, rule };
}

/** Takes the file's bytes. The library lists it only after saveUploadAction. */
export const storeLocalFileRoute = apiRoute(
  { name: "media.storeLocal", auth: "admin", params: localParams, status: 201 },
  async ({ params, req }) => {
    const file = localFile(params.path);
    if (!file || !req.body) throw AppError.notFound("Not found.");
    await writeLocalFile(file.dir, file.pathname, req.body, file.rule.maxSize);
    return null;
  },
);

/** Public, like the files of the real store. */
export async function readLocalFileRoute(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const file = localFile((await params).path);
  const response = file
    ? await localFileResponse(
        file.dir,
        file.pathname,
        file.rule.mimeType,
        req.headers.get("range"),
      )
    : null;
  return response ?? new Response("Not found", { status: 404 });
}
