import type { MessageDTO, Paginated } from "@/lib/dto";
import type {
  ContactMessageInput,
  MESSAGE_BULK_CHANGES,
  MessageListParams,
} from "@/lib/schemas/messages";
import { contactMessageSchema } from "@/lib/schemas/messages";
import { writeAudit, writeAudits } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { consume, minutes } from "@/server/core/rate-limit";
import { getClientIp, getUserAgent } from "@/server/core/request-context";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import { toMessageDTO } from "./messages.model";
import * as repo from "./messages.repository";

const gone = () => AppError.notFound("That message no longer exists.");

// Five messages per IP per hour is plenty for a person and little for a bot.
const SUBMIT_LIMIT = 5;
const SUBMIT_WINDOW_MS = 60 * 60 * 1000;

// ---- public write ----------------------------------------------------------

/** Stores a contact-form submission. The schema refuses a filled honeypot. */
export async function submitContactMessage(
  input: ContactMessageInput,
): Promise<void> {
  const data = contactMessageSchema.parse(input);
  const ip = await getClientIp();
  const limit = await consume(`contact:${ip}`, SUBMIT_LIMIT, SUBMIT_WINDOW_MS);
  if (!limit.allowed) {
    throw AppError.rateLimited(
      `Too many messages from this connection. Try again in ${String(minutes(limit.retryAfterSec))} minutes, or email me directly.`,
    );
  }
  await repo.create({
    name: data.name,
    email: data.email,
    subject: data.subject ?? null,
    body: data.body,
    ip,
    userAgent: await getUserAgent(),
  });
}

// ---- admin reads -----------------------------------------------------------

export async function listMessages(
  params: MessageListParams,
): Promise<Paginated<MessageDTO>> {
  await requireAccess("messages");
  return listMessagesCached(params);
}

async function listMessagesCached(
  params: MessageListParams,
): Promise<Paginated<MessageDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.MESSAGES);
  cacheLife("admin");
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toMessageDTO), meta };
}

export async function getMessageById(id: string): Promise<MessageDTO | null> {
  await requireAccess("messages");
  return getMessageByIdCached(id);
}

async function getMessageByIdCached(id: string): Promise<MessageDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.MESSAGES, CACHE_TAGS.message(id));
  cacheLife("admin");
  const row = await repo.findById(id);
  return row ? toMessageDTO(row) : null;
}

// ---- admin writes ----------------------------------------------------------

export async function setMessageStatus(
  id: string,
  status: "NEW" | "READ" | "ARCHIVED",
): Promise<MessageDTO> {
  const actor = await assertAccess("messages");
  const before = await repo.findById(id);
  if (!before) throw gone();
  if (before.status === status) return toMessageDTO(before);
  const row = await transaction(async (tx) => {
    const updated = await repo.setStatus(id, status, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "message.update",
        targetType: "message",
        targetId: id,
        metadata: { from: before.status, to: status },
      },
      tx,
    );
    return updated;
  });
  return toMessageDTO(row);
}

export async function deleteMessage(id: string): Promise<void> {
  const actor = await assertAccess("messages");
  const target = await repo.findById(id);
  if (!target) throw gone();
  await transaction(async (tx) => {
    await writeAudit(
      {
        actorId: actor.id,
        action: "message.delete",
        targetType: "message",
        targetId: id,
        metadata: { email: target.email },
      },
      tx,
    );
    await repo.remove([id], tx);
  });
}

/** Which messages a bulk change touches, so "read" never un-archives one. */
const BULK_CHANGES = {
  read: { from: ["NEW"], to: "READ" },
  archive: { from: ["NEW", "READ"], to: "ARCHIVED" },
  restore: { from: ["ARCHIVED"], to: "READ" },
} as const;

/** Changes the ticked messages together; ones already there (or gone) are skipped. */
export async function changeMessages(
  ids: string[],
  change: (typeof MESSAGE_BULK_CHANGES)[number],
): Promise<{ count: number }> {
  const actor = await assertAccess("messages");
  const { from, to } = BULK_CHANGES[change];
  return transaction(async (tx) => {
    const rows = await repo.findByIds(ids, from, tx);
    const { count } = await repo.setStatuses(
      rows.map((row) => row.id),
      to,
      tx,
    );
    await writeAudits(
      rows.map((row) => ({
        actorId: actor.id,
        action: "message.update",
        targetType: "message",
        targetId: row.id,
        metadata: { from: row.status, to },
      })),
      tx,
    );
    return { count };
  });
}

export async function deleteMessages(
  ids: string[],
): Promise<{ count: number }> {
  const actor = await assertAccess("messages");
  return transaction(async (tx) => {
    const rows = await repo.findByIds(ids, undefined, tx);
    await writeAudits(
      rows.map((row) => ({
        actorId: actor.id,
        action: "message.delete",
        targetType: "message",
        targetId: row.id,
        metadata: { email: row.email },
      })),
      tx,
    );
    return repo.remove(
      rows.map((row) => row.id),
      tx,
    );
  });
}
