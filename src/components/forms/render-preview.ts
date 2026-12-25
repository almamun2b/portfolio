import type { RenderPreview } from "@/components/ui/rich-text/preview-dialog";
import { previewPostAction } from "@/server/modules/posts/posts.actions";

/** The editor's preview: the server cleans the article the way saving does. */
export const renderPreview: RenderPreview = async (body) => {
  const result = await previewPostAction(null, { body });
  return result.ok
    ? { ok: true, html: result.data.html }
    : { ok: false, error: result.error };
};
