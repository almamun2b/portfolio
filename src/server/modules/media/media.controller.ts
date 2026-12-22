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
import {
  getStorage,
  localMediaDir,
  mediaEnvironment,
} from "@/server/core/storage";
import { localFileResponse, writeLocalFile } from "@/server/core/storage/local";
import { getAdmin } from "@/server/modules/auth/auth.guard";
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

// ---- files this site serves itself -----------------------------------------

const fileParams = z.object({ path: z.array(z.string()) });

function ownFile(path: string[]) {
  const pathname = path.join("/");
  const rule = ownPathnameRule(pathname, mediaEnvironment);
  return rule && { pathname, rule };
}

/** Development and CI: takes the file's bytes. The library lists it only after saveUploadAction. */
export const storeLocalFileRoute = apiRoute(
  { name: "media.storeLocal", auth: "admin", params: fileParams, status: 201 },
  async ({ params, req }) => {
    const file = ownFile(params.path);
    if (!localMediaDir || !file || !req.body)
      throw AppError.notFound("Not found.");
    await writeLocalFile(
      localMediaDir,
      file.pathname,
      req.body,
      file.rule.maxSize,
    );
    return null;
  },
);

const missingFile = () => new Response("Not found", { status: 404 });

/**
 * One file. A private one answers 404 to anybody but a signed-in admin, so its
 * address gives nothing away. On Vercel the admin is sent on to a link that
 * works for a few minutes: large files and video seeking go past this function.
 */
export async function readFileRoute(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const file = ownFile((await params).path);
  if (!file) return missingFile();
  const hidden = file.rule.visibility === "PRIVATE";
  if (hidden && !(await getAdmin())) return missingFile();
  const signed = hidden
    ? await getStorage("PRIVATE")?.signedUrl?.(file.pathname)
    : undefined;
  if (signed)
    return new Response(null, {
      status: 307,
      headers: { Location: signed, "Cache-Control": "private, no-store" },
    });
  const response = localMediaDir
    ? await localFileResponse(
        localMediaDir,
        file.pathname,
        file.rule.mimeType,
        req.headers.get("range"),
        hidden ? "private, no-store" : "public, max-age=3600",
      )
    : null;
  return response ?? missingFile();
}
