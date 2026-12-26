import { CACHE_TAGS, type MutationTags } from "@/server/core/cache";

export const MEDIA_SEARCHABLE_FIELDS = ["name", "fileName", "alt"] as const;

interface WithId {
  id: string;
}

const changed = ({ id }: WithId) => [
  CACHE_TAGS.MEDIA,
  CACHE_TAGS.media(id),
  CACHE_TAGS.AUDIT,
];

export const mediaTags = {
  /** Asking where a file may go changes nothing yet. */
  prepare: () => [],
  create: () => [CACHE_TAGS.MEDIA, CACHE_TAGS.AUDIT],
  sync: (_input: unknown, { moved }: { moved: string[] }) => [
    CACHE_TAGS.MEDIA,
    CACHE_TAGS.AUDIT,
    ...moved.map((id) => CACHE_TAGS.media(id)),
  ],
  /** A new address is written into everything that shows the file. */
  update: (input: WithId, { moved }: { moved: boolean }) => [
    ...changed(input),
    ...(moved
      ? [
          CACHE_TAGS.POSTS,
          CACHE_TAGS.PROJECTS,
          CACHE_TAGS.USERS,
          CACHE_TAGS.SETTINGS,
        ]
      : []),
  ],
  remove: changed,
  removeMany: ({ ids }: { ids: string[] }) => [
    CACHE_TAGS.MEDIA,
    CACHE_TAGS.AUDIT,
    ...ids.map((id) => CACHE_TAGS.media(id)),
  ],
} satisfies MutationTags;
