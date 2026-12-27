/**
 * Calls `onChange` a short pause after anything in a form changed. Returns what
 * stops it.
 */
export function watchForm(
  form: HTMLFormElement,
  pauseMs: number,
  onChange: () => void,
): () => void {
  let timer = 0;
  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(onChange, pauseMs);
  };
  // Hidden inputs (the editor, pickers, lists) change without an event.
  const observer = new MutationObserver(later);
  observer.observe(form, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["value"],
  });
  form.addEventListener("input", later);
  form.addEventListener("change", later);
  return () => {
    window.clearTimeout(timer);
    observer.disconnect();
    form.removeEventListener("input", later);
    form.removeEventListener("change", later);
  };
}
