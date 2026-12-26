import { CACHE_TAGS, type MutationTags } from "@/server/core/cache";

export const accountTags = {
  changePassword: (_input: unknown, result: { userId: string }) => [
    CACHE_TAGS.user(result.userId),
    CACHE_TAGS.sessions(result.userId),
    // Your other sessions end, and the dashboard counts them.
    CACHE_TAGS.DASHBOARD,
    CACHE_TAGS.AUDIT,
  ],
  setProfileImage: (_input: unknown, result: { userId: string }) => [
    CACHE_TAGS.user(result.userId),
    CACHE_TAGS.USERS,
    CACHE_TAGS.AUDIT,
  ],
} satisfies MutationTags;
