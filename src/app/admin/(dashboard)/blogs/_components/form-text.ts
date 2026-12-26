// What is typed into a post form, read from the form itself.

/** Set by the editor, not typed into this form, or shared by both and saved with either. */
export const NOT_TYPED = ["id", "language", "slug", "categoryIds"];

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
