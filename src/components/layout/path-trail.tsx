import { cn } from "cn";
import type { Route } from "next";
import Link from "next/link";

const link =
  "inline-flex min-h-6 items-center rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The breadcrumb of every public page, written as the path it is: `~/blog`,
 * `~/projects/<slug>`. `~` is the home page and every step leads back. The
 * last one is the current page, unless `linkLast`: a post's trail ends at its
 * category, one step above it.
 */
export function PathTrail({
  steps,
  linkLast = false,
  className,
}: {
  steps: { label: string; href: string }[];
  linkLast?: boolean;
  className?: string;
}) {
  return (
    <nav
      // In English on a Bengali post too, like the addresses it shows.
      lang="en"
      aria-label="Breadcrumb"
      className={cn(
        "min-w-0 font-mono text-[0.8rem] text-muted-foreground",
        className,
      )}
    >
      <ol className="flex flex-wrap items-center">
        <li>
          <Link href="/" aria-label="~ Home" className={cn(link, "min-w-6")}>
            ~
          </Link>
        </li>
        {steps.map(({ label, href }, index) => {
          const last = index === steps.length - 1;
          return (
            <li key={href} className="flex min-w-0 items-center">
              <span aria-hidden="true" className="px-px">
                /
              </span>
              {last && !linkLast ? (
                <span aria-current="page" className="text-secondary-strong">
                  {label}
                </span>
              ) : (
                <Link
                  href={href as Route}
                  className={cn(link, last && "text-secondary-strong")}
                >
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
