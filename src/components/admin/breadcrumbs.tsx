"use client";

import { usePathname } from "next/navigation";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { NAV_ITEMS } from "./nav-config";

function labelFor(href: string, previous: string | undefined): string {
  const known = NAV_ITEMS.find((item) => item.href === href);
  if (known) return known.label;
  if (href.endsWith("/new")) return "New";
  if (previous === "users" || previous === "media") return "Details";
  if (previous === "messages") return "Message";
  if (previous === "projects" || previous === "blogs") return "Edit";
  if (href.endsWith("/account")) return "Account";
  if (previous === "ui-kit") {
    const slug = href.split("/").at(-1) ?? "";
    return slug.charAt(0).toUpperCase() + slug.slice(1);
  }
  return "Page";
}

/** Shown while the pathname isn't known yet; keeps the row's height. */
export function BreadcrumbsFallback() {
  return <Breadcrumb items={[{ label: "Admin", href: "/admin" }]} />;
}

/** Trail derived from the URL and the nav registry. Phones show only the current page. */
export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const trail = segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`;
    return {
      href,
      label: index === 0 ? "Admin" : labelFor(href, segments[index - 1]),
    };
  });
  const crumbs = trail.length > 1 ? trail.slice(1) : trail.slice(0, 1);
  const shown =
    trail.length > 1
      ? [trail[0], ...crumbs].filter((c) => c !== undefined)
      : trail;

  return <Breadcrumb items={shown} />;
}
