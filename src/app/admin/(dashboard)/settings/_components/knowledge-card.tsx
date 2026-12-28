"use client";

import { RefreshCw, Square } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { DescriptionList } from "@/components/ui/description-list";
import type { AssistantStatusDTO } from "@/lib/assistant/admin";
import { modelName } from "@/lib/assistant/models";
import { formatDateTime } from "@/lib/format";
import { KnowledgeProgressBar } from "./knowledge-progress";
import { useKnowledgeUpdate } from "./use-knowledge-update";

const number = new Intl.NumberFormat("en");

function searchOf({ vectors, embedding }: AssistantStatusDTO) {
  if (!embedding)
    return "By words only: finding pages by meaning needs a Google Gemini key.";
  if (!vectors)
    return "By words only: this database has no pgvector extension.";
  return "By meaning and by words.";
}

function usageOf({ usage }: AssistantStatusDTO) {
  const tokens = `${number.format(usage.inputTokens)} tokens in, ${number.format(usage.outputTokens)} out`;
  return `${number.format(usage.questions)} questions: ${number.format(usage.unanswered)} without an answer, ${number.format(usage.failed)} failed, ${number.format(usage.notHelpful)} rated not helpful. ${tokens}.`;
}

/** What the assistant works with, and the button that brings its knowledge up to date. */
export function KnowledgeCard({ status }: { status: AssistantStatusDTO }) {
  const { update, start, stop } = useKnowledgeUpdate();
  const busy = update.phase !== "idle";
  const problem =
    update.phase === "idle"
      ? (update.error ??
        (status.stopped?.reason === "error" ? status.stopped.message : null))
      : null;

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
      <KnowledgeProgressBar
        progress={(busy ? update.progress : null) ?? status}
        gone={status.gone}
        stopped={status.stopped}
        state={!busy && status.running ? { phase: "background" } : update}
      />
      {problem ? (
        <Alert tone="danger" title="The last update could not finish" live>
          {problem}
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
        <Button variant="outline" loading={busy} onClick={start}>
          {busy ? null : <RefreshCw aria-hidden="true" />}
          {busy ? "Updating" : "Update knowledge"}
        </Button>
        {busy ? (
          <Button variant="ghost" onClick={stop}>
            <Square aria-hidden="true" /> Stop
          </Button>
        ) : null}
        <ButtonLink href="/admin/assistant" variant="ghost">
          See the questions
        </ButtonLink>
      </div>
    </Card>
  );
}
