"use client";

import { cn } from "cn";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { Select } from "./select";
import { useUrlState } from "./use-url-state";

/**
 * A <select> bound to one query param; choosing an option updates the URL.
 * Without JS it is a GET form with an Apply button that keeps the other params.
 */
export function FilterSelect({
  param,
  label,
  value,
  options,
  allLabel,
  className,
}: {
  param: string;
  label: string;
  value: string | undefined;
  options: { value: string; label: string }[];
  allLabel: string;
  className?: string;
}) {
  const id = useId();
  const pathname = usePathname();
  const { update, pending, current } = useUrlState();
  return (
    <form
      action={pathname}
      method="get"
      className={cn("min-w-36 flex-1 sm:w-44 sm:flex-none", className)}
      data-pending={pending ? "true" : undefined}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Select
        id={id}
        name={param}
        value={value ?? ""}
        onChange={(event) => {
          update({ [param]: event.target.value || undefined });
        }}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      {[...current]
        .filter(([key]) => key !== param && key !== "page")
        .map(([key, kept]) => (
          <input key={key} type="hidden" name={key} value={kept} />
        ))}
      <noscript>
        <button type="submit" className="mt-1 text-sm underline">
          Apply
        </button>
      </noscript>
    </form>
  );
}
