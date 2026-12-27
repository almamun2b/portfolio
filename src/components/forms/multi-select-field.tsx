"use client";

import type { ReactNode } from "react";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { useFieldWiring } from "./form-fields";

/**
 * Several choices from a list, searched by typing and shown as chips. They are
 * posted as repeated inputs (`name=a&name=b`), which the action turns into an
 * array. The order they are chosen in is kept.
 */
export function MultiSelectField({
  name,
  label,
  hint,
  options,
  defaultValues = [],
  values,
  onValuesChange,
  placeholder,
  required,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  options: { value: string; label: string }[];
  defaultValues?: string[] | undefined;
  /** With `onValuesChange`: the page keeps the choice, for example to share it between forms. */
  values?: string[];
  onValuesChange?: (values: string[]) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const { id, error, aria } = useFieldWiring(name, hint);
  return (
    <Field
      id={id}
      name={name}
      label={label}
      hint={hint}
      error={error}
      required={required}
    >
      <Combobox
        {...aria}
        multiple
        name={name}
        label={label}
        options={options}
        {...(values
          ? { value: values, onValueChange: onValuesChange }
          : { defaultValue: defaultValues })}
        placeholder={placeholder}
        clearable
      />
    </Field>
  );
}
