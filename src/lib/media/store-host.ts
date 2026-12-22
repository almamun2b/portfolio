/** Public host of the Vercel Blob store a read-write token belongs to (`vercel_blob_rw_<store>_<secret>`). */
export function blobHost(token: string | undefined): string | null {
  const store = token?.split("_")[3];
  return store ? `${store.toLowerCase()}.public.blob.vercel-storage.com` : null;
}
