import type { ReactNode } from "react";
import { LoadingBoundary } from "@/components/admin/loading-boundary";
import { ListPageSkeleton } from "@/components/admin/skeletons";

export default function Template({ children }: { children: ReactNode }) {
  return (
    <LoadingBoundary fallback={<ListPageSkeleton />}>
      {children}
    </LoadingBoundary>
  );
}
