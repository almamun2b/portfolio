import type { RenderPreview } from "@/components/ui/rich-text/preview-dialog";
import { previewPostAction } from "@/server/modules/posts/posts.actions";

/**
 * The editor's preview: the server cleans the article the way saving does.
 * Files that are only in this browser tab have an address the server would
 * drop, so they go there under a stand-in and get theirs back afterwards.
 */
export const renderPreview: RenderPreview = async (html) => {
  const waiting: string[] = [];
  const body = html.replace(
    /(<(?:img|video|audio)\b[^>]*?\ssrc=")(blob:[^"]+)/g,
    (_, tag: string, url: string) =>
      `${tag}/media/waiting/${String(waiting.push(url) - 1)}`,
  );
  const result = await previewPostAction(null, { body });
  return result.ok
    ? {
        ok: true,
        html: result.data.html.replace(
          /(<(?:img|video|audio)\b[^>]*?\ssrc=")\/media\/waiting\/(\d+)/g,
          (_, tag: string, index: string) =>
            `${tag}${waiting[Number(index)] ?? ""}`,
        ),
      }
    : { ok: false, error: result.error };
};
