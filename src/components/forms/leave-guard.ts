// Asks before unsaved text is left behind. Every form with something to lose
// registers here; one <LeaveDialog> in the admin asks for all of them. Going
// back in the browser is not asked about: Next keeps the page in memory, with
// what was typed.

type Check = () => boolean;
type Ask = (href: string) => void;

const checks = new Set<Check>();
let ask: Ask | null = null;

const somethingUnsaved = () => [...checks].some((check) => check());

function onUnload(event: BeforeUnloadEvent) {
  if (somethingUnsaved()) event.preventDefault();
}

/** A plain press on a link that leaves this page, before Next's own handler. */
function onClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!ask || !(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>("a[href]");
  if (!link || (link.target && link.target !== "_self") || link.download)
    return;
  const { origin, pathname, href } = new URL(link.href);
  // Another site makes the browser itself ask (onUnload).
  if (origin !== location.origin || pathname === location.pathname) return;
  if (!somethingUnsaved()) return;
  event.preventDefault();
  event.stopPropagation();
  ask(href.slice(origin.length));
}

/** Registers one form; call the result when it is gone. */
export function watchLeaving(check: Check): () => void {
  if (checks.size === 0) {
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, { capture: true });
  }
  checks.add(check);
  return () => {
    checks.delete(check);
    if (checks.size > 0) return;
    window.removeEventListener("beforeunload", onUnload);
    document.removeEventListener("click", onClick, { capture: true });
  };
}

export function onAskToLeave(next: Ask): () => void {
  ask = next;
  return () => {
    if (ask === next) ask = null;
  };
}
