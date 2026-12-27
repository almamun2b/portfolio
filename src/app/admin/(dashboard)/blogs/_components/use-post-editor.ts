"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PostCopiesDTO } from "@/lib/dto";
import type { PostLanguage } from "@/lib/post-language";

const sharedIds = (copies: PostCopiesDTO) => [
  ...new Set(
    [copies.BN, copies.EN].flatMap(
      (copy) => copy?.categories.map((category) => category.id) ?? [],
    ),
  ),
];

/** Which language is open, what the two forms share, and what a save does next. */
export function usePostEditor(copies: PostCopiesDTO) {
  const router = useRouter();
  const isNew = !copies.BN && !copies.EN;
  // Bengali first, unless English is the only language there is.
  const start: PostLanguage = copies.EN && !copies.BN ? "EN" : "BN";
  const [language, setLanguage] = useState(start);
  const [opened, setOpened] = useState<PostLanguage[]>([start]);
  const savedSlug = (copies.BN ?? copies.EN)?.slug ?? "";
  const [slug, setSlug] = useState(savedSlug);
  // Both copies' together: posts from before they were shared may differ.
  const [categoryIds, setCategoryIds] = useState(() => sharedIds(copies));
  // What both forms share, as it was saved last.
  const [shared, setShared] = useState(() =>
    JSON.stringify([savedSlug, sharedIds(copies)]),
  );
  // Copies created here, until the page brings them itself.
  const [created, setCreated] = useState<Partial<Record<PostLanguage, string>>>(
    {},
  );

  const open = (next: PostLanguage) => {
    if (!opened.includes(next)) setOpened([...opened, next]);
    setLanguage(next);
  };

  const onSaved = (
    current: PostLanguage,
    post: { id: string; slug: string },
  ) => {
    // One typed while it was being saved stays.
    setSlug((now) => (now === slug ? post.slug : now));
    setShared(JSON.stringify([post.slug, categoryIds]));
    setCreated((before) => ({ ...before, [current]: post.id }));
    if (!isNew) return;
    // The page stays as it is, with the form, its place and the cursor. Only
    // its address changes, so that a reload opens this post again. The page of
    // a saved post (/admin/blogs/<id>) would load the whole editor anew.
    router.replace(`/admin/blogs/new?post=${post.id}`, { scroll: false });
  };

  return {
    sharedChanged: JSON.stringify([slug, categoryIds]) !== shared,
    language,
    opened,
    open,
    slug,
    setSlug,
    categoryIds,
    setCategoryIds,
    created,
    onSaved,
  };
}
