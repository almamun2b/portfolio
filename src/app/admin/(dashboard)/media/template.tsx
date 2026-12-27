import type { ReactNode } from "react";
import { LoadingBoundary } from "@/components/admin/loading-boundary";
import { HeaderSkeleton } from "@/components/admin/skeletons";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";

function Loading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <HeaderSkeleton />
      <div className="flex flex-wrap gap-3 xl:flex-nowrap">
        <Skeleton className="h-11 w-full sm:max-w-sm" />
        <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 xl:flex xl:w-auto">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-full xl:w-44" />
          ))}
        </div>
      </div>
      <Card className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-3 overflow-hidden p-3 sm:grid-cols-3 sm:gap-4 sm:p-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </Card>
    </div>
  );
}

export default function Template({ children }: { children: ReactNode }) {
  return <LoadingBoundary fallback={<Loading />}>{children}</LoadingBoundary>;
}
