"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { PostCopiesDTO } from "@/lib/dto";
import { otherLanguage, type PostLanguage } from "@/lib/post-language";
import { formText, hasPostText } from "./form-text";

/** Which language is open, what the two forms share, and what a save does next. */
export function usePostEditor(copies: PostCopiesDTO) {
  const router = useRouter();
  const isNew = !copies.BN && !copies.EN;
  // Bengali first, unless English is the only language there is.
  const start: PostLanguage = copies.EN && !copies.BN ? "EN" : "BN";
  const [language, setLanguage] = useState(start);
  const [opened, setOpened] = useState<PostLanguage[]>([start]);
  const [slug, setSlug] = useState((copies.BN ?? copies.EN)?.slug ?? "");
  const [startCategories, setStartCategories] = useState<string[]>([]);
  // Copies created while the page is still /admin/blogs/new, with their text then.
  const [saved, setSaved] = useState<
    Partial<Record<PostLanguage, { id: string; text: string }>>
  >({});
  const bengali = useRef<HTMLFormElement>(null);
  const english = useRef<HTMLFormElement>(null);
  const formRefs = { BN: bengali, EN: english };

  const open = (next: PostLanguage) => {
    if (!opened.includes(next)) {
      // The translation starts in the categories of the copy beside it.
      const form = formRefs[otherLanguage(next)].current;
      if (form)
        setStartCategories(
          new FormData(form)
            .getAll("categoryIds")
            .filter((id) => typeof id === "string" && id !== "") as string[],
        );
      setOpened([...opened, next]);
    }
    setLanguage(next);
  };

  /** Text in the other form that leaving this page would lose. */
  const otherHasUnsavedText = (current: PostLanguage) => {
    const other = otherLanguage(current);
    const form = formRefs[other].current;
    if (!form) return false;
    const before = saved[other];
    return before ? before.text !== formText(form) : hasPostText(form);
  };

  const onSaved = (
    current: PostLanguage,
    post: { id: string; slug: string },
  ) => {
    setSlug(post.slug);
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
      [current]: { id: post.id, text: form ? formText(form) : "" },
    });
  };

  return {
    language,
    opened,
    open,
    slug,
    setSlug,
    startCategories,
    saved,
    formRefs,
    onSaved,
  };
}
