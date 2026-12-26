import { cn } from "cn";
import type { ReactNode } from "react";
import { BackLink, type BackTo } from "./back-link";

/**
 * The page's single <h1>, a short description, and the primary actions. A page
 * below a list also gets `back`, a round arrow in front of the title.
 */
export function PageHeader({
  title,
  description,
  actions,
  back,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: BackTo;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {/* Centred on the title's first line. */}
        {back ? (
          <div className="-mt-0.5 shrink-0 sm:mt-0">
            <BackLink {...back} />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="max-w-2xl text-[0.95rem] text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>
      ) : null}
    </header>
  );
}
