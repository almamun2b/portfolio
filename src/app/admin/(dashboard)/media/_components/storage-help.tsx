import { Alert } from "@/components/ui/alert";

/** Shown while the site has nowhere to keep files. */
export function StorageHelp() {
  return (
    <Alert tone="warning" title="File storage is not set up yet">
      <p>
        On Vercel: open Storage, create a public Blob store, connect it to this
        project with its read-write token, then deploy again. On your own
        computer: set <code>MEDIA_LOCAL_DIR</code> in <code>.env</code>. Private
        files need a second store, created as private.
      </p>
    </Alert>
  );
}
