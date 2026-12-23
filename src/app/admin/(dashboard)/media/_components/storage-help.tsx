import { Alert } from "@/components/ui/alert";

/** Shown while the site has nowhere to keep files. */
export function StorageHelp({ problem }: { problem: string }) {
  return (
    <Alert tone="warning" title="File storage is not set up yet">
      <p>
        {problem} The steps for each kind of storage are in{" "}
        <code>docs/VERCEL-SETUP.md</code>. Restart or deploy again afterwards.
      </p>
    </Alert>
  );
}
