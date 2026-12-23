import "server-only";
import {
  BlobNotFoundError,
  del,
  get,
  head,
  issueSignedToken,
  presignUrl,
  put,
  rename,
} from "@vercel/blob";
import {
  LINK_LIFETIME_MS,
  UPLOAD_LIFETIME_MS,
  type MediaStorage,
} from "./types";

const access = "private";

/**
 * A Vercel Blob store, which must be created as Private. Without a token the
 * SDK signs in with the project's own short-lived one (OIDC), on Vercel only.
 */
export function vercelBlobStorage(token: string | undefined): MediaStorage {
  const auth = token ? { token } : {};
  return {
    uploadRequest: async (pathname, { mimeType, size }) => {
      // Good for this one name, type and size, and never for replacing a file.
      const limits = {
        pathname,
        allowedContentTypes: [mimeType],
        maximumSizeInBytes: size,
        validUntil: Date.now() + UPLOAD_LIFETIME_MS,
      };
      const signed = await issueSignedToken({
        ...auth,
        ...limits,
        operations: ["put"],
      });
      const { presignedUrl } = await presignUrl(signed, {
        ...limits,
        operation: "put",
        access,
        addRandomSuffix: false,
        allowOverwrite: false,
        // Blob itself deletes an upload that is never finished; moving the
        // file out of tmp/ takes the time limit off.
        ttlDays: 1,
      });
      return { method: "PUT", url: presignedUrl };
    },
    stat: async (pathname) => {
      try {
        return (await head(pathname, auth)).size;
      } catch (error) {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      }
    },
    read: async (pathname) =>
      (await get(pathname, { ...auth, access }))?.stream ?? null,
    move: async (from, to) => {
      await rename(from, to, { ...auth, access, addRandomSuffix: false });
    },
    remove: async (pathname) => {
      await del(pathname, auth);
    },
    write: async (pathname, body, contentType) => {
      await put(pathname, body, {
        ...auth,
        access,
        contentType,
        addRandomSuffix: false,
        allowOverwrite: true,
      });
    },
    temporaryUrl: async (pathname) => {
      const validUntil = Date.now() + LINK_LIFETIME_MS;
      const signed = await issueSignedToken({
        ...auth,
        pathname,
        operations: ["get"],
        validUntil,
      });
      const { presignedUrl } = await presignUrl(signed, {
        operation: "get",
        access,
        pathname,
        validUntil,
      });
      return presignedUrl;
    },
  };
}
