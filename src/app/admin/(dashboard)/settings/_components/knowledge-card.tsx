"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { DescriptionList } from "@/components/ui/description-list";
import { toast } from "@/components/ui/toast";
import type { AssistantStatusDTO } from "@/lib/assistant/admin";
import { modelName } from "@/lib/assistant/models";
import { formatDateTime } from "@/lib/format";
import { updateKnowledgeAction } from "@/server/modules/assistant/assistant.actions";

const number = new Intl.NumberFormat("en");

function searchOf({ vectors, embedding, waiting }: AssistantStatusDTO) {
  if (!embedding)
    return "By words only: finding pages by meaning needs a Google Gemini key.";
  if (!vectors)
    return "By words only: this database has no pgvector extension.";
  return waiting
    ? `By meaning and by words. ${number.format(waiting)} documents still wait for the meaning part; the daily job goes on with them.`
    : "By meaning and by words.";
}

function usageOf({ usage }: AssistantStatusDTO) {
  const tokens = `${number.format(usage.inputTokens)} tokens in, ${number.format(usage.outputTokens)} out`;
  return `${number.format(usage.questions)} questions: ${number.format(usage.unanswered)} without an answer, ${number.format(usage.failed)} failed, ${number.format(usage.notHelpful)} rated not helpful. ${tokens}.`;
}

/** What the assistant works with, and the button that brings its knowledge up to date. */
export function KnowledgeCard({ status }: { status: AssistantStatusDTO }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const update = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await updateKnowledgeAction(null, {});
        if (!result.ok) setError(result.error);
        else if (result.data.status === "busy")
          toast.info("An update is already running. Look again in a minute.");
        else {
          const { changed, removed } = result.data.report;
          toast.success(
            changed + removed
              ? `Knowledge updated: ${String(changed)} changed, ${String(removed)} removed.`
              : "Nothing changed: the knowledge is up to date.",
          );
        }
      } catch {
        setError(
          "It took too long or the connection was lost. Update again: it goes on where it stopped.",
        );
      }
      router.refresh();
    });
  };

  return (
    <Card className="flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Knowledge</h2>
        <p className="text-sm text-muted-foreground">
          The assistant answers from the published projects, posts and profile.
          That is updated by itself when you save something, and once a day.
        </p>
      </div>
      {status.models.length ? null : (
        <Alert tone="warning" title="The assistant can't answer yet">
          None of the chosen models has a key. Open the AI models tab above and
          save one. Until then visitors see your email and WhatsApp instead.
        </Alert>
      )}
      {(error ?? status.problem) ? (
        <Alert tone="danger" title="The last update is not complete">
          {error ??
            `${status.problem ?? ""} The assistant works with what it has; try again later.`}
        </Alert>
      ) : null}
      <DescriptionList
        items={[
          {
            term: "Answers",
            value: status.models.length
              ? status.models.map(modelName).join(", then ")
              : "No model",
          },
          { term: "Search", value: searchOf(status) },
          {
            term: "Index",
            value: `${number.format(status.documents)} documents in ${number.format(status.passages)} passages`,
          },
          {
            term: "Last update",
            value: status.running
              ? "Running now"
              : status.updatedAt
                ? formatDateTime(status.updatedAt)
                : "Never",
          },
          {
            term: `Last ${String(status.usage.days)} days`,
            value: usageOf(status),
          },
        ]}
      />
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" loading={pending} onClick={update}>
          {pending ? null : <RefreshCw aria-hidden="true" />}
          {pending ? "Updating" : "Update knowledge"}
        </Button>
        <ButtonLink href="/admin/assistant" variant="ghost">
          See the questions
        </ButtonLink>
      </div>
    </Card>
  );
}
