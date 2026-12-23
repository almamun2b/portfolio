"use client";

import {
  Suspense,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const never = () => () => undefined;

/**
 * Shows `fallback` while the content loads, but only when navigating inside
 * the admin. On an open or a reload there is no boundary: the server sends the
 * finished page in one piece. With <Suspense> React would send the
 * placeholder, keep the content hidden and swap it in 300 ms later at the
 * soonest, so a reload looked like everything vanished and came back.
 */
export function LoadingBoundary({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  const fromServer = useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
  // Fixed for as long as this part of the page lives, or it would be rebuilt.
  const [plain] = useState(fromServer);
  return plain ? children : <Suspense fallback={fallback}>{children}</Suspense>;
}
