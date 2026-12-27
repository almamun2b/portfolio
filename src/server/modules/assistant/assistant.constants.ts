import type { MutationTags } from "@/server/core/cache";

// What visitors ask is never cached: every question changes it, and only the
// admin's conversations page reads it.
export const assistantTags = {
  ask: () => [],
  rate: () => [],
} satisfies MutationTags;
