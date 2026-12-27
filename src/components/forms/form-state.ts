"use client";

import { createContext, useContext } from "react";
import type { FieldErrors } from "@/lib/action-result";
import type { BeforeSend } from "./use-before-send";
import type { Problem } from "./use-ready";

export interface FormState {
  /** Field name -> messages from the last Server Action result. */
  errors: FieldErrors;
  pending: boolean;
  /** Something in the form is not saved yet; only for a form with `guard`. */
  unsaved: boolean;
  /** What still has to change before it can be saved; only for a form with `guard`. */
  problems: Problem[];
  /** Shows what is wrong with one of those and moves there. */
  goTo: (name: string) => void;
  /** Adds something to do between the check and sending; the result takes it away. */
  beforeSend: (step: BeforeSend) => () => void;
}

const FormStateContext = createContext<FormState>({
  errors: {},
  pending: false,
  unsaved: false,
  problems: [],
  goTo: () => undefined,
  beforeSend: () => () => undefined,
});

export const FormStateProvider = FormStateContext.Provider;

/** Read by fields and the submit button inside an <ActionForm>. */
export function useFormState(): FormState {
  return useContext(FormStateContext);
}
