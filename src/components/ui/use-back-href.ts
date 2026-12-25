"use client";

import { useSyncExternalStore } from "react";

/**
 * The list as it was when you left it (`/admin/blogs?searchTerm=mail&page=2`),
 * or the plain list when you came from somewhere else. It is read from the
 * tab's own history, walking back through the pages below the list. Browsers
 * without the Navigation API get the plain list.
 */
function lastList(href: string): string {
  if (!("navigation" in window)) return href;
  const { currentEntry } = window.navigation;
  const entries = window.navigation.entries();
  for (let at = currentEntry?.index ?? -1; at >= 0; at -= 1) {
    const address = entries[at]?.url;
    if (!address) break;
    const { pathname, search } = new URL(address);
    if (pathname === href) return `${pathname}${search}`;
    if (!pathname.startsWith(`${href}/`)) break;
  }
  return href;
}

function subscribe(onChange: () => void) {
  if (!("navigation" in window)) return () => undefined;
  const { navigation } = window;
  navigation.addEventListener("currententrychange", onChange);
  return () => {
    navigation.removeEventListener("currententrychange", onChange);
  };
}

export function useBackHref(href: string): string {
  return useSyncExternalStore(
    subscribe,
    () => lastList(href),
    () => href,
  );
}
