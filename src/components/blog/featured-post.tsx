import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { PostSummaryDTO } from "@/lib/dto";
import { POST_LANGUAGE, postHref } from "@/lib/post-language";
import { PostAuthor } from "./post-author";
import { PostCover } from "./post-cover";
import { PostMeta } from "./post-meta";

/** The large card at the top of /blog. The title link stretches over it. */
export function FeaturedPost({
  post,
  translated,
}: {
  post: PostSummaryDTO;
  /** The page also holds this card in the other language. */
  translated: boolean;
}) {
  const text = POST_LANGUAGE[post.language];
  return (
    <article
      lang={text.tag}
      // One copy of a translated post shows (globals.css).
      data-translated={translated ? text.tag : undefined}
      className="group relative isolate grid items-center gap-5 overflow-hidden rounded-3xl border border-border glass p-3 transition-[box-shadow,border-color] duration-500 focus-within:border-border-glow hover:border-border-glow hover:shadow-lift lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10 lg:p-3.5"
    >
      <PostCover
        title={post.title}
        src={post.coverUrl}
        alt={post.coverAlt}
        sizes="(min-width: 1024px) 38rem, 92vw"
        // Only one of two copies is seen, and the browser would fetch both.
        priority={!translated}
        inView
      />
      <div className="flex flex-col gap-4 px-2.5 pb-4 lg:px-0 lg:py-5 lg:pr-8">
        <PostMeta post={post}>
          <Badge variant="solid" size="md">
            {post.featured ? text.featured : text.newest}
          </Badge>
        </PostMeta>
        <h2 className="text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">
          <Link
            href={postHref(post)}
            prefetch
            className="rounded-sm after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {post.title}
          </Link>
        </h2>
        <p className="line-clamp-3 leading-relaxed text-muted-foreground">
          {post.excerpt}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <PostAuthor />
          {/* The title is the link; this only shows where it leads. */}
          <span
            aria-hidden="true"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary-strong"
          >
            {text.readArticle}
            <ArrowRight className="size-4 transition-transform duration-300 ease-spring group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </article>
  );
}
