const MAC_KEYS: Record<string, string> = { Mod: "⌘", Shift: "⇧", Alt: "⌥" };

const isMac = () =>
  typeof navigator !== "undefined" &&
  /mac|iphone|ipad/i.test(navigator.userAgent);

/** "Mod+Shift+L" the way this computer's keyboard names it. */
export const keysLabel = (keys: string, mac = isMac()) =>
  mac
    ? keys
        .split("+")
        .map((part) => MAC_KEYS[part] ?? part)
        .join("")
    : keys.replace("Mod", "Ctrl");

/** The same for `aria-keyshortcuts`. */
export const ariaKeys = (keys: string, mac = isMac()) =>
  keys.replace("Mod", mac ? "Meta" : "Control");
