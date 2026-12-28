"use client";

import type { ReactNode } from "react";
import { useControllableState } from "./use-controllable-state";

export interface Option {
  value: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  /** Draws the label in this `font-family`. */
  font?: string;
  /** Options with the same group are listed together under its name. */
  group?: string;
  disabled?: boolean;
}

interface Single {
  multiple?: false;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}
interface Multiple {
  multiple: true;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
}

export type SelectionProps = (Single | Multiple) & {
  /** Offer "Select all" above the options (multiple only). */
  selectAll?: boolean;
  /** Most values that can be chosen (multiple only). */
  max?: number;
  clearable?: boolean;
};

/** What a press on `value` leaves chosen. */
export function toggleValue(
  values: string[],
  value: string,
  { multiple, max }: { multiple: boolean; max?: number | undefined },
): string[] {
  if (!multiple) return [value];
  if (values.includes(value)) return values.filter((v) => v !== value);
  return max !== undefined && values.length >= max
    ? values
    : [...values, value];
}

/**
 * "Select all" over the options on show: chooses every enabled one, or clears
 * them when all are chosen already. Choices outside the list are kept.
 */
export function toggleAll(
  values: string[],
  options: Pick<Option, "value" | "disabled">[],
  max = Infinity,
): string[] {
  const enabled = options.filter((o) => !o.disabled).map((o) => o.value);
  if (enabled.every((value) => values.includes(value)))
    return values.filter((value) => !enabled.includes(value));
  return [...new Set([...values, ...enabled])].slice(0, max);
}

/** Single and multiple choice behind one list of values. */
export function useSelection(props: SelectionProps) {
  const initial = props.multiple
    ? (props.defaultValue ?? [])
    : props.defaultValue
      ? [props.defaultValue]
      : [];
  const controlled =
    props.value === undefined
      ? undefined
      : props.multiple
        ? props.value
        : props.value
          ? [props.value]
          : [];
  const [values, setValues] = useControllableState<string[]>({
    value: controlled,
    defaultValue: initial,
    onChange: (next) => {
      if (props.multiple) props.onValueChange?.(next);
      else props.onValueChange?.(next[0] ?? "");
    },
  });
  return {
    values,
    setValues,
    initial,
    full:
      props.multiple === true &&
      props.max !== undefined &&
      values.length >= props.max,
    toggle: (value: string) => {
      setValues(
        toggleValue(values, value, {
          multiple: props.multiple === true,
          max: props.max,
        }),
      );
    },
  };
}

/** Options with every typed word in their label, group or description, in any order. */
export function filterOptions(options: Option[], query: string): Option[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return options;
  return options.filter(({ label, group, description }) => {
    const text = [label, group, description].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
