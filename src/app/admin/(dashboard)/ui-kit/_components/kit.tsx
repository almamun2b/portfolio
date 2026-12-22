import { cn } from "cn";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { KIT_SECTIONS, type KitSlug } from "./sections";

/** Links between the kit's pages; the current one is marked for everyone. */
export function KitNav({ current }: { current: KitSlug }) {
  return (
    <nav aria-label="UI kit sections">
      <ul className="flex flex-wrap gap-2">
        {KIT_SECTIONS.map((section) => (
          <li key={section.slug}>
            <Link
              href={`/admin/ui-kit/${section.slug}` as Route}
              aria-current={section.slug === current ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full border border-border-strong bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                "aria-[current=page]:border-transparent aria-[current=page]:bg-gradient-button aria-[current=page]:text-primary-foreground",
              )}
            >
              <section.icon aria-hidden="true" className="size-4" />
              {section.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A titled group of examples. */
export function KitGroup({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-7 first:border-0 first:pt-0">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description ? (
          <p className="max-w-2xl text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** Two columns from `lg` up. */
export function KitGrid({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid gap-4 lg:grid-cols-2", className)}>{children}</div>
  );
}

/** One example: what it is, whether the browser or we draw it, and the thing itself. */
export function Example({
  title,
  kind,
  note,
  defaults,
  wide = false,
  row = false,
  children,
}: {
  title: string;
  kind?: "native" | "custom";
  note?: ReactNode;
  /** What you get when these props are left out, e.g. "size md". */
  defaults?: string;
  /** Take the full width of a <KitGrid>. */
  wide?: boolean;
  /** Lay the children out in a wrapping row. */
  row?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-3xl border border-border bg-card p-5",
        wide && "lg:col-span-2",
      )}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">{title}</h3>
          {kind ? (
            <Badge variant={kind === "native" ? "outline" : "default"}>
              {kind === "native" ? "Native" : "Custom"}
            </Badge>
          ) : null}
        </div>
        {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
        {defaults ? (
          <p className="text-xs text-muted-foreground">
            Default:{" "}
            <span className="font-medium text-foreground">{defaults}</span>
          </p>
        ) : null}
      </div>
      <div
        className={
          row ? "flex flex-wrap items-center gap-3" : "flex flex-col gap-4"
        }
      >
        {children}
      </div>
    </div>
  );
}
