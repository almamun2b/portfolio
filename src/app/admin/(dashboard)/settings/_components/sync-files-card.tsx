"use client";

import { RefreshCw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NativeProgress } from "@/components/ui/native";
import { DRIVER_LABELS, type MediaDriver } from "@/lib/media/storage-config";
import type { StorageChoice } from "@/server/modules/media/media.storage";
import { useSyncFiles } from "./use-sync-files";

const filesOf = (count: number) =>
  `${String(count)} ${count === 1 ? "file" : "files"}`;

/** Brings older files to the store that is saved above, and to the right folder in it. */
export function SyncFilesCard({
  current,
  choices,
  misplaced,
}: {
  current: MediaDriver;
  choices: StorageChoice[];
  misplaced: number;
}) {
  // In the middle of a sentence.
  const target = DRIVER_LABELS[current].replace(/^This/, "this");
  const elsewhere = choices.filter(
    ({ driver, files }) => driver !== current && files > 0,
  );
  const reachable = elsewhere.filter(({ problem }) => !problem);
  const count = reachable.reduce((sum, { files }) => sum + files, misplaced);
  const { running, total, done, failed, error, sync } = useSyncFiles(
    current,
    count,
  );
  const ready = !choices.find(({ driver }) => driver === current)?.problem;

  return (
    <Card className="flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Sync older files</h2>
        <p className="text-sm text-muted-foreground">
          {elsewhere.length || misplaced
            ? `Brings the files you already have to this project's folder in ${target}, and opens them from there afterwards. Links stay the same. Copies in another store are not deleted.`
            : `Nothing to sync: every file is in ${target}.`}
        </p>
      </div>
      {elsewhere.length || misplaced ? (
        <ul className="flex flex-col gap-1 text-sm">
          {elsewhere.map(({ driver, files, problem }) => (
            <li key={driver}>
              {DRIVER_LABELS[driver]}: {filesOf(files)}
              {problem ? ` that can't be copied. ${problem}` : ""}
            </li>
          ))}
          {misplaced ? (
            <li>
              {DRIVER_LABELS[current]}: {filesOf(misplaced)} in another folder
            </li>
          ) : null}
        </ul>
      ) : null}
      {running ? (
        <div className="flex flex-col gap-2">
          <NativeProgress
            aria-label="Files synced"
            value={done + failed.length}
            max={Math.max(total, 1)}
          />
          <p role="status" className="text-sm text-muted-foreground">
            {done} of {total} copied. Keep this page open.
          </p>
        </div>
      ) : null}
      {!running && (error ?? failed.length) ? (
        <Alert tone="danger" title="Some files were not copied">
          {error ??
            `They stay where they were: ${failed.join(", ")}. Sync again to retry.`}
        </Alert>
      ) : null}
      {count > 0 || running ? (
        <div>
          <Button
            variant="outline"
            disabled={running || !ready}
            onClick={() => void sync()}
          >
            <RefreshCw aria-hidden="true" />
            {running ? "Syncing" : `Sync ${filesOf(count)} to ${target}`}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
