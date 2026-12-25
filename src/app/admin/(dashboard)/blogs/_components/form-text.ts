// What is typed into a post form, read from the form itself.

/** Set by the editor, not typed into this form, or shared by both and saved with either. */
const NOT_TYPED = new Set(["id", "language", "slug", "categoryIds"]);

export const formText = (form: HTMLFormElement): string =>
  JSON.stringify(
    [...new FormData(form)].filter(([name]) => !NOT_TYPED.has(name)),
  );

/** True once there is something to lose: words, or a picture. */
export function hasPostText(form: HTMLFormElement): boolean {
  const data = new FormData(form);
  return ["title", "excerpt", "body", "coverUrl", "seoTitle", "seoDescription"]
    .map((name) => data.get(name))
    .some(
      (value) =>
        typeof value === "string" &&
        (/<(img|video|iframe|figure)/.test(value) ||
          value.replace(/<[^>]*>|&nbsp;/g, "").trim() !== ""),
    );
}
