"use client";

import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import type { PostHeading } from "@/lib/rich-text/headings";
import { useActiveHeading } from "./use-active-heading";

/** Table of contents beside the post, with the section being read marked. */
export function PostToc({
  title,
  headings,
}: {
  title: string;
  headings: PostHeading[];
}) {
  const active = useActiveHeading(headings.map(({ id }) => id));
  const list = useRef<HTMLOListElement>(null);

  // A list taller than the window follows the reading by itself.
  useEffect(() => {
    const box = list.current;
    const link = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !link) return;
    box.scrollTo({ top: link.offsetTop - box.clientHeight / 2 });
  }, [active]);

  return (
    <nav aria-label={title} className="flex min-h-0 flex-col">
      <p className="mb-3 text-sm font-semibold">{title}</p>
      <ol
        ref={list}
        className="relative min-h-0 scrollbar-none overflow-y-auto overscroll-contain mask-b-from-[calc(100%-1.5rem)] pb-6 text-sm motion-safe:scroll-smooth"
      >
        {headings.map(({ id, text }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={id === active ? "location" : undefined}
              className={cn(
                "block rounded-r-lg border-l-2 py-1.5 pr-2 pl-3.5 leading-snug transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                id === active
                  ? "border-primary bg-muted font-medium text-primary-strong"
                  : "border-border-strong text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The same list folded above the post, where there is no room beside it. */
export function PostTocFolded({
  title,
  headings,
  className,
}: {
  title: string;
  headings: PostHeading[];
  className?: string;
}) {
  return (
    <details
      className={cn(
        "group/toc rounded-2xl border border-border glass",
        className,
      )}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden="true"
          className="size-4 text-muted-foreground transition-transform duration-300 group-open/toc:rotate-180"
        />
      </summary>
      <nav aria-label={title}>
        <ol className="flex flex-col px-4 pb-3 text-sm">
          {headings.map(({ id, text }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                // Folded again, so the post is back in view.
                onClick={(event) => {
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                }}
                className="block rounded-sm py-2 leading-snug text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}
