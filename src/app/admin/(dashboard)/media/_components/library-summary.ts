import { formatBytes } from "@/lib/files";
import type { MediaUsage } from "@/lib/media/rules";

/** The line under the page's title: "12 files not used, 34 MB." */
export function librarySummary(
  { count, size }: { count: number; size: number },
  usage?: MediaUsage,
): string {
  if (count === 0 && !usage)
    return "Images, videos, audio and documents for posts and projects.";
  const files = `${String(count)} ${count === 1 ? "file" : "files"}`;
  if (usage === "UNUSED") return `${files} not used, ${formatBytes(size)}.`;
  if (usage === "USED") return `${files} in use, ${formatBytes(size)}.`;
  return `${files}, ${formatBytes(size)} used.`;
}
