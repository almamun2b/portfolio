/** What is in a form right now, as text that can be compared. */
export const formText = (
  form: HTMLFormElement,
  ignore: readonly string[] = [],
): string =>
  JSON.stringify(
    [...new FormData(form)].filter(
      ([name, value]) => !ignore.includes(name) && typeof value === "string",
    ),
  );
