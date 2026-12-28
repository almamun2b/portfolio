import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/format";
import { getConversation } from "@/server/modules/assistant/assistant-admin.service";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { ConversationTurn } from "../_components/conversation-turn";
import { DeleteConversation } from "../_components/delete-conversation";

export const metadata: Metadata = { title: "Conversation" };

export default async function ConversationPage({
  params,
}: PageProps<"/admin/assistant/[id]">) {
  await requireAccess("assistant");
  const { id } = await params;
  const conversation = await getConversation(id);
  if (!conversation) notFound();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/admin/assistant", label: "Back to the questions" }}
        title="Conversation"
        description={
          <>
            Started{" "}
            <time dateTime={conversation.createdAt}>
              {formatDateTime(conversation.createdAt)}
            </time>
            . Deleted by itself on{" "}
            <time dateTime={conversation.expiresAt}>
              {formatDateTime(conversation.expiresAt)}
            </time>
            .
          </>
        }
        actions={<DeleteConversation id={conversation.id} />}
      />
      {conversation.turns.map((turn) => (
        <ConversationTurn key={turn.id} turn={turn} />
      ))}
    </div>
  );
}
