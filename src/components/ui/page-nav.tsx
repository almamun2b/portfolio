import { cn } from "cn";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { pageWindow } from "@/lib/page-window";
import { buttonVariants } from "./button-variants";
import { PendingMark } from "./pending-mark";

/**
 * - `corners`: a line above, Previous and Next in the corners, numbers between
 *   them. For the end of a public list.
 * - `inline`: arrows and numbers side by side. For the foot of a table.
 * - `simple`: Previous, "2 of 8", Next. Where the page numbers don't matter.
 */
export type PageNavVariant = "corners" | "inline" | "simple";

interface PageNavProps {
  page: number;
  pageCount: number;
  /** Address of a page, so every control is a link and works without JS. */
  href: (page: number) => Route;
  variant?: PageNavVariant;
  /** Accessible name; give each one its own when a page has several. */
  label?: string;
  /** False for a list that changes in place. */
  scroll?: boolean;
  onNavigate?: () => void;
  className?: string;
}

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The page links of every list on the site and in the admin. */
export function PageNav({
  variant = "corners",
  label = "Pagination",
  className,
  ...props
}: PageNavProps) {
  const { page, pageCount } = props;
  const inline = variant === "inline";
  const count = (
    <p className="text-center text-sm text-muted-foreground tabular-nums">
      {page} of {Math.max(pageCount, 1)}
    </p>
  );
  return (
    <nav
      aria-label={label}
      className={cn(
        inline
          ? "flex items-center gap-1.5"
          : "grid grid-cols-[1fr_auto_1fr] items-center gap-3",
        variant === "corners" && "border-t border-border-strong pt-7",
        className,
      )}
    >
      <Step
        {...props}
        to={page - 1}
        icon={inline}
        className="justify-self-start"
      >
        <ArrowLeft aria-hidden="true" />
        <span className={cn(inline && "sr-only")}>Previous</span>
      </Step>
      {variant === "corners" ? (
        <>
          <div className="sm:hidden">{count}</div>
          <Numbers {...props} className="hidden sm:flex" />
        </>
      ) : inline ? (
        <Numbers {...props} small />
      ) : (
        count
      )}
      <Step {...props} to={page + 1} icon={inline} className="justify-self-end">
        <span className={cn(inline && "sr-only")}>Next</span>
        <ArrowRight aria-hidden="true" />
      </Step>
    </nav>
  );
}

type StepsProps = Pick<
  PageNavProps,
  "page" | "pageCount" | "href" | "scroll" | "onNavigate" | "className"
>;

function Numbers({
  page,
  pageCount,
  href,
  scroll,
  onNavigate,
  small = false,
  className,
}: StepsProps & { small?: boolean }) {
  return (
    <ol className={cn("flex items-center gap-1.5", className)}>
      {pageWindow(page, pageCount).map((n, i) =>
        n === null ? (
          <li
            key={`gap-${String(i)}`}
            aria-hidden="true"
            className="px-1 text-muted-foreground"
          >
            …
          </li>
        ) : (
          <li key={n}>
            <Link
              href={href(n)}
              scroll={scroll}
              onNavigate={onNavigate}
              aria-label={`Page ${String(n)}`}
              aria-current={n === page ? "page" : undefined}
              className={cn(
                "inline-flex items-center justify-center rounded-full px-2 text-sm font-semibold tabular-nums transition-colors",
                small ? "h-9 min-w-9" : "h-10.5 min-w-10.5",
                focus,
                n === page
                  ? "bg-gradient-button text-primary-foreground shadow-button"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {n}
              <PendingMark />
            </Link>
          </li>
        ),
      )}
    </ol>
  );
}

/** Previous or Next. At the end of the list it stays in place, but is no link. */
function Step({
  pageCount,
  href,
  scroll,
  onNavigate,
  to,
  icon,
  className,
  children,
}: StepsProps & { to: number; icon: boolean; children: ReactNode }) {
  const classes = cn(
    buttonVariants({ variant: "outline", size: icon ? "icon-sm" : "sm" }),
    !icon && "h-10.5 px-5",
    className,
  );
  if (to < 1 || to > pageCount)
    return (
      <span role="link" aria-disabled="true" className={classes}>
        {children}
      </span>
    );
  return (
    <Link
      href={href(to)}
      scroll={scroll}
      onNavigate={onNavigate}
      className={classes}
    >
      {children}
      <PendingMark />
    </Link>
  );
}
