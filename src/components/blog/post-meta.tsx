import { cn } from "cn";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { PostSummaryDTO } from "@/lib/dto";
import { POST_LANGUAGE } from "@/lib/post-language";

/** Categories, date, and reading time on one line, in the post's language. */
export function PostMeta({
  post,
  children,
  className,
}: {
  post: PostSummaryDTO;
  /** Badges that go before the categories. */
  children?: ReactNode;
  className?: string;
}) {
  const text = POST_LANGUAGE[post.language];
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground",
        className,
      )}
    >
      {children}
      {post.categories.map((category) => (
        <Link
          key={category.id}
          href={`/blog?category=${category.slug}` as Route}
          className="relative z-20 inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Badge size="md">{category.name}</Badge>
        </Link>
      ))}
      {post.publishedAt ? (
        <time dateTime={post.publishedAt}>{text.date(post.publishedAt)}</time>
      ) : null}
      <span aria-hidden="true">·</span>
      <span>{text.minutes(post.readingMinutes)}</span>
    </div>
  );
}
