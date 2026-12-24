"use client";

import { useRouter } from "next/navigation";
import { Fragment, type ReactNode } from "react";

/**
 * Starts its content over each time the page is opened from a link. Next keeps
 * the last pages in memory with everything typed into them, so "New post"
 * after creating one showed the old text again. Going back or forward in the
 * browser still brings unsaved text back.
 */
export function FreshOnVisit({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={bfcacheId}>{children}</Fragment>;
}
