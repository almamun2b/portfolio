// A tiny external store, so any client code (a form's success handler) can
// call toast.success() without a provider or prop drilling.

export type ToastTone = "success" | "warning" | "error" | "info" | "loading";
export type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface ToastOptions {
  description?: string;
  /** One follow-up, such as Undo. It must also be reachable elsewhere. */
  action?: { label: string; onClick: () => void };
}
interface ToastItem extends ToastOptions {
  id: number;
  tone: ToastTone;
  message: string;
}
interface State {
  items: ToastItem[];
  position: ToastPosition;
}

const MAX_SHOWN = 4;
let state: State = { items: [], position: "bottom-right" };
let nextId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => {
    listener();
  });
};

export const toastItems = () => state;
export const subscribeToToasts = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function dismissToast(id: number) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  set({ items: state.items.filter((item) => item.id !== id) });
}

function startTimer(item: ToastItem) {
  clearTimeout(timers.get(item.id));
  // A loading toast stays until it is replaced or dismissed.
  if (item.tone === "loading") return;
  const base = item.tone === "error" || item.tone === "warning" ? 8000 : 4500;
  timers.set(
    item.id,
    setTimeout(
      () => {
        dismissToast(item.id);
      },
      item.action ? 10_000 : base,
    ),
  );
}

export function pauseToasts() {
  timers.forEach((timer) => {
    clearTimeout(timer);
  });
  timers.clear();
}

export function resumeToasts() {
  state.items.forEach(startTimer);
}

/** Adds a toast, or replaces the one with `id` (a loading toast that finished). */
function push(
  tone: ToastTone,
  message: string,
  options: ToastOptions = {},
  id = nextId++,
): number {
  const item: ToastItem = { ...options, id, tone, message };
  const exists = state.items.some((current) => current.id === id);
  const items = exists
    ? state.items.map((current) => (current.id === id ? item : current))
    : [...state.items, item];
  items.slice(0, -MAX_SHOWN).forEach((old) => {
    clearTimeout(timers.get(old.id));
    timers.delete(old.id);
  });
  set({ items: items.slice(-MAX_SHOWN) });
  startTimer(item);
  return id;
}

const show = (tone: ToastTone) => (message: string, options?: ToastOptions) => {
  push(tone, message, options);
};

export const toast = {
  success: show("success"),
  warning: show("warning"),
  error: show("error"),
  info: show("info"),
  /** Shows a spinner until `work` settles, then says how it ended. */
  promise: <T>(
    work: Promise<T>,
    text: { loading: string; success: string; error: string },
  ) => {
    const id = push("loading", text.loading);
    work.then(
      () => push("success", text.success, {}, id),
      () => push("error", text.error, {}, id),
    );
  },
  /** Where toasts appear; the admin uses the default, bottom right. */
  setPosition: (position: ToastPosition) => {
    set({ position });
  },
};
