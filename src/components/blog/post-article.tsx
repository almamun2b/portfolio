import type { Route } from "next";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import type { PostDTO } from "@/lib/dto";
import {
  blogPostingJsonLd,
  breadcrumbJsonLd,
  serializeJsonLd,
} from "@/lib/jsonld";
import {
  POST_LANGUAGE,
  postHref,
  type PostLanguage,
} from "@/lib/post-language";
import { wrapTables } from "@/lib/rich-text/tables";
import { TranslationLink } from "./language-switch";
import { PostCover } from "./post-cover";

/** One post in its own language, for /blog/<slug> and /bn/blog/<slug>. */
export function PostArticle({
  post,
  languages,
}: {
  post: PostDTO;
  /** Every language the post is published in, its own included. */
  languages: PostLanguage[];
}) {
  const text = POST_LANGUAGE[post.language];
  const others = languages.filter((language) => language !== post.language);
  return (
    <article lang={text.tag} aria-labelledby="page-title" className="pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([
            blogPostingJsonLd(post),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Blog", path: "/blog" },
              { name: post.title, path: postHref(post) },
            ]),
          ]),
        }}
      />
      <Container className="flex max-w-3xl flex-col gap-6 pt-10 sm:pt-14">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <nav aria-label="Breadcrumb">
            <Link
              href="/blog"
              className="inline-flex min-h-6 items-center rounded-sm font-mono text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {text.back}
            </Link>
          </nav>
          {others.map((language) => (
            <TranslationLink
              key={language}
              language={language}
              href={postHref({ slug: post.slug, language })}
            />
          ))}
        </div>
        <header className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
            {post.publishedAt ? (
              <time dateTime={post.publishedAt}>
                {text.date(post.publishedAt)}
              </time>
            ) : null}
            <span aria-hidden="true">·</span>
            <span>{text.minutes(post.readingMinutes)}</span>
          </div>
          <h1
            id="page-title"
            className="text-4xl font-bold tracking-tight text-balance"
          >
            {post.title}
          </h1>
          <p className="text-lg text-muted-foreground">{post.excerpt}</p>
          {post.categories.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {post.categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/blog?category=${category.slug}` as Route}
                    className="inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Badge variant="outline" size="md">
                      {category.name}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </header>
        <PostCover
          title={post.title}
          src={post.coverUrl}
          alt={post.coverAlt}
          sizes="(min-width: 768px) 48rem, 92vw"
          priority
        />
        {/* Sanitized on every write (core/rich-text.ts), never raw editor output. */}
        <div
          className="rich-text"
          dangerouslySetInnerHTML={{
            __html: wrapTables(post.body, text.table),
          }}
        />
      </Container>
    </article>
  );
}
