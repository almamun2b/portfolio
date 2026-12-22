/** Host of the files in the Vercel Blob store a read-write token belongs to (`vercel_blob_rw_<store>_<secret>`). */
export function blobHost(
  token: string | undefined,
  access: "public" | "private" = "public",
): string | null {
  const store = token?.split("_")[3];
  return store
    ? `${store.toLowerCase()}.${access}.blob.vercel-storage.com`
    : null;
}
