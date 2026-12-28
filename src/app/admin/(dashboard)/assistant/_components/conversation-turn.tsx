import type { Route } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DescriptionList } from "@/components/ui/description-list";
import type { ConversationTurnDTO } from "@/lib/assistant/admin";
import { formatDateTime } from "@/lib/format";
import { OutcomeBadge, RatingBadge } from "./outcome-badge";

const seconds = (ms: number | null) =>
  ms === null ? null : `${(ms / 1000).toFixed(1)} s`;

/** A question, its answer as the model wrote it (with the numbers of its sources), and how it came about. */
export function ConversationTurn({ turn }: { turn: ConversationTurnDTO }) {
  return (
    <Card
      id={turn.id}
      className="flex scroll-mt-24 flex-col gap-4 p-5 target:border-primary sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <OutcomeBadge outcome={turn.outcome} />
        <RatingBadge rating={turn.rating} />
        <time dateTime={turn.createdAt}>{formatDateTime(turn.createdAt)}</time>
      </div>
      <h2 className="font-semibold wrap-break-word whitespace-pre-wrap">
        {turn.question}
      </h2>
      <p className="leading-relaxed wrap-break-word whitespace-pre-wrap">
        {turn.answer || (
          <span className="text-muted-foreground">No answer was given.</span>
        )}
      </p>
      {turn.sources.length ? (
        <ul className="flex flex-col gap-1 text-sm" aria-label="Sources">
          {turn.sources.map((source) => (
            <li key={source.n}>
              [{source.n}]{" "}
              <Link
                href={source.url as Route}
                className="rounded-sm text-primary-strong underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                {source.title}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {turn.contact ? (
        <p className="text-sm text-muted-foreground">
          Offered to send a message: “{turn.contact.message}”
        </p>
      ) : null}
      <details className="text-sm">
        <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          Details
        </summary>
        <DescriptionList
          className="mt-2"
          items={[
            { term: "Model", value: turn.model ?? "None answered" },
            { term: "Prompt version", value: turn.promptVersion },
            {
              term: "Tokens",
              value:
                turn.inputTokens === null
                  ? "Not reported"
                  : `${String(turn.inputTokens)} in, ${String(turn.outputTokens ?? 0)} out`,
            },
            { term: "Search", value: seconds(turn.searchMs) ?? "Not reached" },
            {
              term: "First word",
              value: seconds(turn.firstWordMs) ?? "Not reached",
            },
            { term: "Whole answer", value: seconds(turn.totalMs) },
          ]}
        />
      </details>
    </Card>
  );
}
