import type { ZodError } from "zod";
import type { FieldErrors } from "./action-result";

// The two steps around a schema, the same in the browser and on the server, so
// both read a form alike and name its fields alike.

/**
 * FormData to a plain object. A name that appears more than once (a group of
 * checkboxes) becomes an array, so multi-select fields work without JS.
 */
export function toObject(input: unknown): unknown {
  if (!(input instanceof FormData)) return input;
  const out: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const [key, value] of input.entries()) {
    const existing = out[key];
    if (existing === undefined) out[key] = value;
    else
      out[key] = Array.isArray(existing)
        ? [...existing, value]
        : [existing, value];
  }
  return out;
}

/** Field name -> messages. `_` holds what belongs to no field. */
export function toFieldErrors(error: ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
