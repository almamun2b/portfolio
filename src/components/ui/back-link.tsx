"use client";

import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import { ButtonLink } from "./button-link";
import { useBackHref } from "./use-back-href";

export interface BackTo {
  /** The list this page belongs to. */
  href: Route;
  /** Where it leads, e.g. "Back to posts". */
  label: string;
}

/**
 * From a page to the list it belongs to, with the search, filters and page the
 * list had. A round arrow beside the title, or the label in words (`text`).
 */
export function BackLink({
  href,
  label,
  text = false,
}: BackTo & { text?: boolean }) {
  const to = useBackHref(href) as Route;
  if (text)
    return (
      <ButtonLink href={to} variant="outline">
        {label}
      </ButtonLink>
    );
  return (
    <ButtonLink
      href={to}
      variant="outline"
      size="icon-sm"
      aria-label={label}
      title={label}
    >
      <ArrowLeft aria-hidden="true" />
    </ButtonLink>
  );
}
