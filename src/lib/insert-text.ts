/**
 * Puts text at the cursor of a field, in place of what is selected, and moves
 * the cursor behind it. React and native listeners see it as if it was typed.
 */
export function insertText(
  field: HTMLInputElement | HTMLTextAreaElement,
  text: string,
) {
  const start = field.selectionStart ?? field.value.length;
  field.setRangeText(text, start, field.selectionEnd ?? start, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.focus();
}
