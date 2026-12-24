"use client";

import { cn } from "cn";
import type { Route } from "next";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  POST_LANGUAGE,
  POST_LANGUAGES,
  type PostLanguage,
} from "@/lib/post-language";
import { BLOG_LANGUAGE_KEY } from "./blog-language-init";

type Tag = (typeof POST_LANGUAGE)[PostLanguage]["tag"];

/** Remembers the choice and applies it to every list on the page (globals.css). */
function choose(tag: Tag) {
  document.documentElement.dataset.blogLang = tag;
  try {
    localStorage.setItem(BLOG_LANGUAGE_KEY, tag);
  } catch {
    // Storage blocked: the choice lasts for this page view only.
  }
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-blog-lang"],
  });
  return () => {
    observer.disconnect();
  };
}

// Coloured by <html data-blog-lang>, which is set before the first paint, so
// the right one is lit from the start. aria-pressed follows once React runs.
const PRESSED: Record<PostLanguage, string> = {
  EN: "in-data-[blog-lang=en]:bg-gradient-button in-data-[blog-lang=en]:text-primary-foreground in-data-[blog-lang=en]:shadow-button",
  BN: "in-data-[blog-lang=bn]:bg-gradient-button in-data-[blog-lang=bn]:text-primary-foreground in-data-[blog-lang=bn]:shadow-button",
};

/** Bengali or English for the posts that exist in both. Hidden without JavaScript, where every post shows. */
export function LanguageSwitch({ className }: { className?: string }) {
  const current = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.blogLang ?? null,
    () => null,
  );
  return (
    <div
      role="group"
      aria-label="Language of the posts"
      className={cn(
        "hidden w-fit gap-1 rounded-full border border-border glass p-1.5 in-data-[blog-lang]:flex",
        className,
      )}
    >
      {POST_LANGUAGES.map((language) => {
        const { tag, label } = POST_LANGUAGE[language];
        return (
          <button
            key={language}
            type="button"
            lang={tag}
            aria-pressed={current === tag}
            onClick={() => {
              choose(tag);
            }}
            className={cn(
              "inline-flex min-h-10 cursor-pointer items-center rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              PRESSED[language],
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Link from a post to its translation. Following it is a choice, so the list remembers it. */
export function TranslationLink({
  href,
  language,
}: {
  href: Route;
  language: PostLanguage;
}) {
  const { tag, readHere } = POST_LANGUAGE[language];
  return (
    <Link
      href={href}
      hrefLang={tag}
      lang={tag}
      prefetch
      onClick={() => {
        choose(tag);
      }}
      className="inline-flex min-h-6 items-center rounded-sm text-sm font-medium text-primary-strong underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {readHere}
    </Link>
  );
}
