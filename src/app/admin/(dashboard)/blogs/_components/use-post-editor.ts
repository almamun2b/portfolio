"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { PostCopiesDTO } from "@/lib/dto";
import { otherLanguage, type PostLanguage } from "@/lib/post-language";
import { formText } from "@/components/forms/form-text";
import { NOT_TYPED, hasPostText } from "./form-text";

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
  // Copies created while the page is still /admin/blogs/new, with their text then.
  const [saved, setSaved] = useState<
    Partial<Record<PostLanguage, { id: string; text: string }>>
  >({});
  const bengali = useRef<HTMLFormElement>(null);
  const english = useRef<HTMLFormElement>(null);
  const formRefs = { BN: bengali, EN: english };

  const open = (next: PostLanguage) => {
    if (!opened.includes(next)) setOpened([...opened, next]);
    setLanguage(next);
  };

  /** Text in the other form that leaving this page would lose. */
  const otherHasUnsavedText = (current: PostLanguage) => {
    const other = otherLanguage(current);
    const form = formRefs[other].current;
    if (!form) return false;
    const before = saved[other];
    return before
      ? before.text !== formText(form, NOT_TYPED)
      : hasPostText(form);
  };

  const onSaved = (
    current: PostLanguage,
    post: { id: string; slug: string },
  ) => {
    setSlug(post.slug);
    setShared(JSON.stringify([post.slug, categoryIds]));
    if (!isNew) {
      router.refresh();
      return;
    }
    if (!otherHasUnsavedText(current)) {
      router.replace(`/admin/blogs/${post.id}`);
      return;
    }
    const form = formRefs[current].current;
    setSaved({
      ...saved,
      [current]: { id: post.id, text: form ? formText(form, NOT_TYPED) : "" },
    });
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
    saved,
    formRefs,
    onSaved,
  };
}
