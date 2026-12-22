import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { NativeProgress } from "@/components/ui/native";
import { LoadingBar, LoadingState, Spinner } from "@/components/ui/spinner";
import { TableSkeleton } from "@/components/ui/data-table";
import { Example, KitGrid, KitGroup } from "./kit";

export function LoadingSection() {
  return (
    <>
      <KitGroup title="Spinners">
        <KitGrid>
          <Example title="Sizes" defaults="size sm" row>
            {(["xs", "sm", "md", "lg"] as const).map((size) => (
              <Spinner key={size} size={size} className="text-primary-strong" />
            ))}
          </Example>
          <Example title="In buttons" row>
            <Button size="sm" loading>
              Saving
            </Button>
            <Button variant="soft" loading>
              Checking
            </Button>
            <Button variant="danger" loading>
              Deleting
            </Button>
          </Example>
          <Example title="Whole panel" wide>
            <LoadingState label="Loading messages" />
          </Example>
        </KitGrid>
      </KitGroup>
      <KitGroup
        title="Progress"
        description="Filled when the length is known, sweeping when it isn't."
      >
        <KitGrid>
          <Example
            title="Known length"
            kind="custom"
            defaults="tone brand, size md"
          >
            <LoadingBar label="Example, 35%" value={35} size="sm" />
            <LoadingBar label="Example, 60%" value={60} showValue />
            <LoadingBar
              label="Example, 50%"
              value={50}
              tone="secondary"
              showValue
            />
            <LoadingBar
              label="Storage, 85%"
              value={85}
              tone="warning"
              size="lg"
              showValue
            />
            <LoadingBar
              label="Example, complete"
              value={100}
              tone="success"
              showValue
            />
            <LoadingBar
              label="Over the limit"
              value={97}
              tone="danger"
              showValue
            />
          </Example>
          <Example title="Unknown length" kind="custom">
            <LoadingBar label="Working, small" size="sm" />
            <LoadingBar label="Working" />
            <LoadingBar label="Working, large" size="lg" />
          </Example>
          <Example title="<progress>" kind="native" wide>
            <NativeProgress aria-label="Example, 45%" value={45} />
            <NativeProgress aria-label="Working" />
          </Example>
        </KitGrid>
      </KitGroup>
      <KitGroup
        title="Skeletons"
        description="They hold the shape of what is coming, so nothing jumps."
      >
        <KitGrid>
          <Example title="Text and avatar">
            <div className="flex items-center gap-4">
              <Skeleton className="size-12 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
          </Example>
          <Example title="Card">
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-4 w-2/3" />
          </Example>
          <Example title="Table" wide>
            <TableSkeleton rows={3} columns={4} />
          </Example>
        </KitGrid>
      </KitGroup>
    </>
  );
}
