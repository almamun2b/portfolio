import type { ReactNode } from "react";
import { LoadingBoundary } from "@/components/admin/loading-boundary";
import { CardGridSkeleton, HeaderSkeleton } from "@/components/admin/skeletons";

function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <HeaderSkeleton back />
      <CardGridSkeleton count={2} />
    </div>
  );
}

export default function Template({ children }: { children: ReactNode }) {
  return <LoadingBoundary fallback={<Loading />}>{children}</LoadingBoundary>;
}
