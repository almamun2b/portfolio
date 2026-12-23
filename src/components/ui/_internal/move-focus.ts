/**
 * Arrow keys, Home, End and typing a letter move focus between the matching
 * elements inside `container` (menus, radio cards, toolbars). Returns true when
 * the key was used, with its default already prevented.
 */
export function moveFocus(
  event: React.KeyboardEvent<HTMLElement>,
  selector: string,
  { typeahead = false }: { typeahead?: boolean } = {},
): HTMLElement | null {
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(selector),
  ];
  if (!items.length) return null;
  const index = items.indexOf(document.activeElement as HTMLElement);
  let target: HTMLElement | undefined;
  if (event.key === "ArrowDown" || event.key === "ArrowRight")
    target = items[(index + 1) % items.length];
  else if (event.key === "ArrowUp" || event.key === "ArrowLeft")
    target = items.at(index <= 0 ? -1 : index - 1);
  else if (event.key === "Home") target = items[0];
  else if (event.key === "End") target = items.at(-1);
  else if (typeahead && isLetter(event)) {
    const letter = event.key.toLowerCase();
    target = [...items.slice(index + 1), ...items.slice(0, index + 1)].find(
      (item) => item.textContent.trim().toLowerCase().startsWith(letter),
    );
  }
  if (!target) return null;
  event.preventDefault();
  target.focus();
  return target;
}

export const isLetter = (event: React.KeyboardEvent) =>
  event.key.length === 1 &&
  event.key !== " " &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.altKey;
