import { CACHE_TAGS, type MutationTags } from "@/server/core/cache";

// What visitors ask is never cached: every question changes it, and only the
// admin reads it. Nor is the state of the index. The audit log is.
export const assistantTags = {
  ask: () => [],
  rate: () => [],
  testModel: () => [],
  sync: () => [CACHE_TAGS.AUDIT, CACHE_TAGS.DASHBOARD],
  removeConversation: () => [CACHE_TAGS.AUDIT, CACHE_TAGS.DASHBOARD],
} satisfies MutationTags;
