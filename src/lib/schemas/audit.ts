import { z } from "zod";
import { listBase, sortOrder } from "./common";

export const auditListParamsSchema = z.object({
  ...listBase,
  sortOrder,
  // "auth", "user" ... the prefix before the first dot of `action`.
  area: z
    .enum([
      "auth",
      "user",
      "session",
      "project",
      "post",
      "category",
      "media",
      "message",
      "settings",
    ])
    .optional()
    .catch(undefined),
});
export type AuditListParams = z.output<typeof auditListParamsSchema>;
