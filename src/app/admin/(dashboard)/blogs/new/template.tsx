import type { ReactNode } from "react";
import { LoadingBoundary } from "@/components/admin/loading-boundary";
import { PageSkeleton } from "@/components/admin/skeletons";

export default function Template({ children }: { children: ReactNode }) {
  return (
    <LoadingBoundary fallback={<PageSkeleton back />}>
      {children}
    </LoadingBoundary>
  );
}
