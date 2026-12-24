import { cn } from "cn";
import Link from "next/link";
import type { NavItem } from "@/content/navigation";

export function isActive(pathname: string | null, href: string) {
  if (pathname === null || href.includes("#")) return false;
  // Bengali posts live at /bn/blog/…, and belong to the same menu item.
  const path = pathname.replace(/^\/bn(?=\/)/, "");
  return href === "/" ? path === "/" : path.startsWith(href);
}

/**
 * Desktop navigation: a glass pill with the current page outlined. It takes
 * the pathname as a prop (null renders no active item), so the server can
 * render it as the Suspense fallback of <CurrentMainNav> for routes whose
 * URL isn't known until request time.
 */
export function MainNav({
  items,
  pathname,
}: {
  items: readonly NavItem[];
  pathname: string | null;
}) {
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center gap-1 rounded-full border border-border glass p-1.5">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-[color,background-color,box-shadow] duration-200",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "bg-primary/12 text-foreground shadow-[0_0_14px] inset-ring-[1.5px] shadow-primary/25 inset-ring-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
