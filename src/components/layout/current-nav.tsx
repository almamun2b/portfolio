"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { MainNav } from "./main-nav";
import { MobileNav } from "./mobile-nav";

// The only places in the public chrome that read the URL. Every public page is
// rendered for its own address (`ensureStatic` on the slug routes), so the
// highlight is in the HTML and needs no <Suspense>.

export function CurrentMainNav(
  props: Omit<ComponentProps<typeof MainNav>, "pathname">,
) {
  return <MainNav {...props} pathname={usePathname()} />;
}

export function CurrentMobileNav(
  props: Omit<ComponentProps<typeof MobileNav>, "pathname">,
) {
  return <MobileNav {...props} pathname={usePathname()} />;
}
