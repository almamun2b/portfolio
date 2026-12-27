import { ArrowRight } from "lucide-react";
import { Container, PAGE_TOP } from "@/components/layout/container";
import { PathTrail } from "@/components/layout/path-trail";
import { ButtonLink } from "@/components/ui/button-link";
import type { PostDTO, PostSummaryDTO } from "@/lib/dto";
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
import { withHeadingIds } from "@/lib/rich-text/headings";
import { highlightCode } from "@/lib/rich-text/highlight-html";
import { withResponsiveImages, type ImageSizes } from "@/lib/rich-text/images";
import { wrapTables } from "@/lib/rich-text/tables";
import { TranslationLink } from "./language-switch";
import { PostAuthor } from "./post-author";
import { PostCover } from "./post-cover";
import { PostMeta } from "./post-meta";
import { PostShare } from "./post-share";
import { PostToc, PostTocFolded } from "./post-toc";
import { RelatedPosts } from "./related-posts";

/** One post in its own language, for /blog/<slug> and /bn/blog/<slug>. */
export function PostArticle({
  post,
  languages,
  related,
  imageSizes,
}: {
  post: PostDTO;
  /** Every language the post is published in, its own included. */
  languages: PostLanguage[];
  related: PostSummaryDTO[];
  /** Of the library's pictures in the text. */
  imageSizes: ImageSizes;
}) {
  const text = POST_LANGUAGE[post.language];
  const { html, headings } = withHeadingIds(
    highlightCode(
      wrapTables(withResponsiveImages(post.body, imageSizes), text.table),
    ),
  );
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
              // The same steps as the trail on the page.
              ...post.categories.slice(0, 1).map(({ name, slug }) => ({
                name,
                path: `/blog?category=${slug}`,
              })),
              { name: post.title, path: postHref(post) },
            ]),
          ]),
        }}
      />
      <Container className={PAGE_TOP}>
        <PostHead post={post} languages={languages} />
        <PostCover
          title={post.title}
          src={post.coverUrl}
          alt={post.coverAlt}
          sizes="(min-width: 1024px) 58rem, 92vw"
          priority
          whole
          className="mt-9 aspect-1200/630 w-full rounded-3xl sm:mt-11 lg:aspect-2/1 xl:aspect-auto xl:h-160"
        />
        {/* Contents and text sit together in the middle, under the wider cover. */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:mt-16 lg:grid-cols-[15rem_minmax(0,50rem)] lg:justify-center lg:gap-18">
          <aside className="hidden lg:block">
            <div className="sticky top-28 flex max-h-[calc(100dvh-8.5rem)] flex-col gap-5">
              {headings.length > 0 ? (
                <PostToc title={text.contents} headings={headings} />
              ) : null}
              <PostShare post={post} inline />
            </div>
          </aside>
          <div className="min-w-0">
            {headings.length > 0 ? (
              <PostTocFolded
                title={text.contents}
                headings={headings}
                className="mb-8 lg:hidden"
              />
            ) : null}
            {/* Sanitized on every write (core/rich-text.ts), never raw editor output. */}
            <div
              className="rich-text"
              dangerouslySetInnerHTML={{ __html: html }}
            />
            <div className="mt-10 lg:hidden">
              <PostShare post={post} />
            </div>
            <ContactBox language={post.language} />
          </div>
        </div>
        <RelatedPosts posts={related} language={post.language} />
      </Container>
    </article>
  );
}

/** Trail, categories and date, title, summary, and author. */
function PostHead({
  post,
  languages,
}: {
  post: PostDTO;
  languages: PostLanguage[];
}) {
  const [category] = post.categories;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <PathTrail
          linkLast
          steps={[
            { label: "blog", href: "/blog" },
            ...(category
              ? [
                  {
                    label: category.slug,
                    href: `/blog?category=${category.slug}`,
                  },
                ]
              : []),
          ]}
        />
        {languages
          .filter((language) => language !== post.language)
          .map((language) => (
            <TranslationLink
              key={language}
              language={language}
              href={postHref({ slug: post.slug, language })}
            />
          ))}
      </div>
      <header className="mt-9 flex flex-col gap-5 sm:mt-11">
        <PostMeta post={post} />
        <h1
          id="page-title"
          className="max-w-6xl text-[clamp(2rem,4.2vw,3.375rem)] leading-[1.12] font-bold tracking-tight text-pretty"
        >
          {post.title}
        </h1>
        <p className="max-w-5xl text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl sm:leading-relaxed">
          {post.excerpt}
        </p>
        <PostAuthor />
      </header>
    </>
  );
}

/** The step after reading: the contact page. */
function ContactBox({ language }: { language: PostLanguage }) {
  const text = POST_LANGUAGE[language];
  return (
    <div className="mt-12 flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-border-strong glass p-6 sm:p-7">
      <div className="flex flex-col gap-1">
        <p className="font-display text-xl font-bold">{text.contactTitle}</p>
        <p className="text-muted-foreground">{text.contactText}</p>
      </div>
      <ButtonLink href="/contact">
        {text.contact} <ArrowRight aria-hidden="true" />
      </ButtonLink>
    </div>
  );
}
