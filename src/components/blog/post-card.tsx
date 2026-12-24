import { cn } from "cn";
import type { Route } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { POST_LANGUAGE, postHref } from "@/lib/post-language";
import type { PostSummary } from "@/server/modules/content/posts.service";
import { PostCover } from "./post-cover";

/** Card linking to a post. The title link stretches over the card. */
export function PostCard({
  post,
  translated,
  headingLevel = 2,
  className,
}: {
  post: PostSummary;
  /** The list also holds this post in the other language. */
  translated: boolean;
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const text = POST_LANGUAGE[post.language];
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article
      lang={text.tag}
      className={cn(
        "group relative isolate flex flex-col gap-4 overflow-hidden rounded-3xl border border-border glass p-2.5 pb-5",
        "transition-[translate,box-shadow,border-color] duration-500 ease-spring focus-within:border-border-glow hover:-translate-y-1.5 hover:border-border-glow hover:shadow-lift",
        className,
      )}
    >
      <PostCover
        title={post.title}
        src={post.coverUrl}
        alt={post.coverAlt}
        sizes="(min-width: 1280px) 26rem, (min-width: 768px) 45vw, 92vw"
      />
      <div className="flex flex-1 flex-col gap-2.5 px-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
          {post.publishedAt ? (
            <time dateTime={post.publishedAt}>
              {text.date(post.publishedAt)}
            </time>
          ) : null}
          <span aria-hidden="true">·</span>
          <span>{text.minutes(post.readingMinutes)}</span>
          {/* Not translated: say so to readers of the other language (globals.css). */}
          {translated ? null : (
            <Badge
              variant="secondary"
              data-language-note={text.tag}
              className="font-sans"
            >
              {text.label}
            </Badge>
          )}
        </div>
        <Heading className="text-lg leading-snug font-semibold">
          <Link
            href={postHref(post)}
            prefetch
            className="rounded-sm after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {post.title}
          </Link>
        </Heading>
        <p className="line-clamp-4 text-[0.9rem] leading-relaxed text-muted-foreground">
          {post.excerpt}
        </p>
        {post.categories.length > 0 ? (
          <ul className="mt-auto flex flex-wrap gap-2 pt-1">
            {post.categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/blog?category=${category.slug}` as Route}
                  className="relative z-20 inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Badge variant="outline">{category.name}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}
