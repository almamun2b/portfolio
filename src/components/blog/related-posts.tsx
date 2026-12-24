import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import type { PostSummaryDTO } from "@/lib/dto";
import { POST_LANGUAGE, type PostLanguage } from "@/lib/post-language";
import { PostCard } from "./post-card";

/** What to read next, under the post. */
export function RelatedPosts({
  posts,
  language,
}: {
  posts: PostSummaryDTO[];
  /** Of the post above. */
  language: PostLanguage;
}) {
  if (posts.length === 0) return null;
  const text = POST_LANGUAGE[language];
  return (
    <section
      aria-labelledby="more-posts"
      className="mt-20 border-t border-border-strong pt-12"
    >
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <h2
          id="more-posts"
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          {text.more}
        </h2>
        <ButtonLink href="/blog" variant="outline" size="sm">
          {text.allPosts} <ArrowRight aria-hidden="true" />
        </ButtonLink>
      </div>
      <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard
              post={post}
              translated={post.language === language}
              headingLevel={3}
              className="h-full"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
