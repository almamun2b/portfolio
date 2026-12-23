import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import type { MediaDriver } from "@/lib/media/storage-config";
import { syncMediaAction } from "@/server/modules/media/media.actions";

interface SyncState {
  running: boolean;
  total: number;
  done: number;
  failed: string[];
  error: string | null;
}

const IDLE: SyncState = {
  running: false,
  total: 0,
  done: 0,
  failed: [],
  error: null,
};

/** Asks the server for one step after another until every file had its turn. */
export function useSyncFiles(mediaDriver: MediaDriver, count: number) {
  const router = useRouter();
  const [state, setState] = useState(IDLE);

  const sync = async () => {
    let done = 0;
    const failed: string[] = [];
    let error: string | null = null;
    setState({ ...IDLE, running: true, total: count });
    try {
      let after: string | null = null;
      do {
        const result = await syncMediaAction(null, { mediaDriver, after });
        if (!result.ok) {
          error = result.error;
          break;
        }
        done += result.data.moved.length;
        failed.push(...result.data.failed);
        after = result.data.next;
        setState({
          running: true,
          total: count,
          done,
          failed: [...failed],
          error,
        });
      } while (after);
    } catch {
      error = "The connection was lost. Sync again to copy the rest.";
    }
    setState({ running: false, total: count, done, failed, error });
    if (!error && !failed.length)
      toast.success(`${String(done)} ${done === 1 ? "file" : "files"} synced.`);
    router.refresh();
  };

  return { ...state, sync };
}
