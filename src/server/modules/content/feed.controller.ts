import "server-only";
import { rssFeed } from "@/lib/feed";
import type { PostLanguage } from "@/lib/post-language";
import { getPosts } from "./posts.service";

/** Prerendered like the pages, and refreshed by the same tags. */
export async function feedResponse(language: PostLanguage): Promise<Response> {
  return new Response(rssFeed(language, await getPosts()), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
