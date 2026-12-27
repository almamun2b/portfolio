import type { FieldErrors } from "@/lib/action-result";

// Every field wraps itself in `data-field="<name>"`. That finds it from the name
// an error has, also when what is posted is a hidden input (the editor, a picker).

/** "media.0.alt" belongs to the field "media". */
export const fieldOf = (key: string) => key.split(".")[0] ?? key;

const wrapperOf = (form: HTMLFormElement, name: string) =>
  form.querySelector<HTMLElement>(`[data-field="${CSS.escape(name)}"]`);

/** What to focus in a field, the best first: a toolbar's buttons come before the text they work on. */
const CONTROLS = [
  '[aria-invalid="true"]',
  '[role="textbox"]',
  'input:not([type="hidden"], [type="file"]), textarea, select',
  "button",
];

/** A field's label without what stands in brackets behind it, such as "(required)". */
export const labelOf = (form: HTMLFormElement, name: string): string | null =>
  wrapperOf(form, name)
    ?.querySelector("label, legend")
    ?.textContent.replace(/\s*\([^)]*\)\s*$/, "")
    .trim() ?? null;

export function focusField(form: HTMLFormElement, name: string): boolean {
  const wrapper = wrapperOf(form, name);
  for (const selector of CONTROLS) {
    const control = wrapper?.querySelector<HTMLElement>(selector);
    if (!control) continue;
    control.focus();
    return true;
  }
  return false;
}

/** The fields with an error that are on the page, from top to bottom. */
export function fieldsWith(
  form: HTMLFormElement,
  errors: FieldErrors,
): string[] {
  const names = new Set(Object.keys(errors).map(fieldOf));
  return [...form.querySelectorAll<HTMLElement>("[data-field]")]
    .map((wrapper) => wrapper.dataset.field ?? "")
    .filter((name) => names.has(name));
}
