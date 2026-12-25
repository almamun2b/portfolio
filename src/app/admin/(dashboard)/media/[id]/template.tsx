import type { ReactNode } from "react";
import { LoadingBoundary } from "@/components/admin/loading-boundary";
import { HeaderSkeleton } from "@/components/admin/skeletons";
import { Skeleton } from "@/components/ui/misc";

function Loading() {
  return (
    <div className="flex flex-col gap-6">
      <HeaderSkeleton back />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <Skeleton className="aspect-video w-full rounded-3xl" />
        <Skeleton className="h-96 w-full rounded-3xl" />
      </div>
    </div>
  );
}

export default function Template({ children }: { children: ReactNode }) {
  return <LoadingBoundary fallback={<Loading />}>{children}</LoadingBoundary>;
}
