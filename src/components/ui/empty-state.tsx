import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** "Nothing here" with a way forward. Use for empty lists and no-result searches. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  heading: Heading = "h2",
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** "h1" when nothing else on the page is its heading. */
  heading?: "h1" | "h2";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "my-auto flex flex-col items-center justify-center gap-3 px-6 py-14 text-center",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-14 place-items-center rounded-2xl border border-border-strong bg-gradient-tile text-primary-strong"
      >
        <Icon className="size-6" />
      </span>
      <Heading className="text-lg font-semibold">{title}</Heading>
      {description ? (
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
