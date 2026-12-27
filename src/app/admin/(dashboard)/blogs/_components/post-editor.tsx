"use client";

import { ExternalLink } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@/components/ui/tabs";
import type { PostCopiesDTO } from "@/lib/dto";
import {
  EDITOR_LANGUAGES,
  POST_LANGUAGE,
  otherLanguage,
  postHref,
} from "@/lib/post-language";
import { PostForm } from "./post-form";
import { usePostEditor } from "./use-post-editor";

/**
 * One post in both languages. The switch in the header picks the form; each
 * language is a form of its own and saves only itself, apart from the slug and
 * the categories, which both share. A form stays mounted
 * once opened, so switching never loses what was typed. A save stays where it is,
 * because the other language is usually written next.
 */
export function PostEditor({
  copies = {},
  categories,
}: {
  /** None for a new post. */
  copies?: PostCopiesDTO;
  categories: { value: string; label: string }[];
}) {
  const editor = usePostEditor(copies);
  const { language } = editor;
  const post = copies[language];
  const other = copies[otherLanguage(language)];
  const shown = post ?? other;
  const { name } = POST_LANGUAGE[language];

  let description = "Each language has its own form and saves on its own.";
  if (post)
    description = `${postHref(post)} · ${String(post.readingMinutes)} min read`;
  else if (other)
    description = `Not written in ${name} yet. Readers get the ${POST_LANGUAGE[other.language].name} post until it is.`;

  return (
    <Tabs
      defaultValue={language}
      value={language}
      onValueChange={(value) => {
        editor.open(value === "EN" ? "EN" : "BN");
      }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        back={{ href: "/admin/blogs", label: "Back to posts" }}
        title={
          shown ? (
            <span lang={POST_LANGUAGE[shown.language].tag}>{shown.title}</span>
          ) : (
            "New post"
          )
        }
        description={description}
        actions={
          <>
            {post?.status === "PUBLISHED" ? (
              <ButtonLink href={postHref(post)} variant="outline" external>
                <ExternalLink aria-hidden="true" /> View on site
              </ButtonLink>
            ) : null}
            <TabsList label="Post language">
              {EDITOR_LANGUAGES.map((value) => (
                <TabsTrigger key={value} value={value}>
                  <span lang={POST_LANGUAGE[value].tag}>
                    {POST_LANGUAGE[value].label}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </>
        }
      />
      {EDITOR_LANGUAGES.map((value) => (
        <TabsPanel key={value} value={value}>
          {editor.opened.includes(value) ? (
            <PostForm
              language={value}
              postId={copies[value]?.id ?? editor.created[value]}
              post={copies[value]}
              slug={editor.slug}
              onSlugChange={editor.setSlug}
              categoryIds={editor.categoryIds}
              onCategoriesChange={editor.setCategoryIds}
              categories={categories}
              onSaved={(result) => {
                editor.onSaved(value, result);
              }}
              sharedChanged={editor.sharedChanged}
            />
          ) : null}
        </TabsPanel>
      ))}
    </Tabs>
  );
}
