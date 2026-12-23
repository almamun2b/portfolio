"use client";

import { Select } from "@/components/ui/select";
import { useUrlState } from "@/components/ui/use-url-state";
import type { MediaListParams } from "@/lib/schemas/media";

const ORDERS = [
  ["createdAt:desc", "Newest first"],
  ["createdAt:asc", "Oldest first"],
  ["name:asc", "Name, A to Z"],
  ["name:desc", "Name, Z to A"],
  ["size:desc", "Largest first"],
  ["size:asc", "Smallest first"],
] as const;

/** A grid has no column headers to press, so sorting is a dropdown. */
export function MediaSort({
  sortBy,
  sortOrder,
}: Pick<MediaListParams, "sortBy" | "sortOrder">) {
  const { update, pending } = useUrlState();
  return (
    <div className="w-full sm:w-44" data-pending={pending ? "true" : undefined}>
      <Select
        aria-label="Sort by"
        value={`${sortBy}:${sortOrder}`}
        onChange={(event) => {
          const [by, order] = event.target.value.split(":");
          update({ sortBy: by, sortOrder: order });
        }}
      >
        {ORDERS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
    </div>
  );
}
