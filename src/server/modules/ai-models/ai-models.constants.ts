import { CACHE_TAGS, type MutationTags } from "@/server/core/cache";

// SETTINGS also brings the assistant's knowledge up to date
// (assistant.trigger.ts): with a first key for Google, the search by meaning
// can begin.
const changed = () => [CACHE_TAGS.SETTINGS, CACHE_TAGS.AUDIT];

/** What there is to choose from changes nothing for the assistant itself. */
const listed = () => [CACHE_TAGS.AUDIT];

export const aiModelsTags = {
  update: changed,
  add: listed,
  remove: listed,
  saveKey: changed,
  deleteKey: changed,
  list: () => [],
} satisfies MutationTags;
