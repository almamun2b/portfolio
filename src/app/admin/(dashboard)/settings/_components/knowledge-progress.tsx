import { Badge } from "@/components/ui/badge";
import { LoadingBar } from "@/components/ui/spinner";
import type { KnowledgeProgress, SyncStop } from "@/lib/assistant/admin";

const number = new Intl.NumberFormat("en");
const plural = (count: number, one: string) =>
  `${number.format(count)} ${one}${count === 1 ? "" : "s"}`;

const WHY: Record<SyncStop["reason"], string> = {
  minute:
    "Google's free quota gives only so much a minute. Update knowledge goes on by itself, minute after minute, while this page is open.",
  day: "Today's free quota at Google is used up. The daily job goes on with the rest, or update again tomorrow.",
  busy: "Google didn't answer in time. Update again in a few minutes.",
  time: "The last run had no time left. Update knowledge to go on.",
  error: "",
};

export type KnowledgeState =
  | { phase: "idle" }
  /** Started by a save or the daily job, not from this page. */
  | { phase: "background" }
  | { phase: "working" }
  | { phase: "waiting"; seconds: number };

function badgeOf(state: KnowledgeState, left: number) {
  if (state.phase === "working" || state.phase === "background")
    return (
      <Badge variant="secondary" dot>
        Updating
      </Badge>
    );
  if (state.phase === "waiting")
    return (
      <Badge variant="secondary" dot>
        Waiting for Google
      </Badge>
    );
  return left ? (
    <Badge variant="warning" dot>
      {plural(left, "document")} to update
    </Badge>
  ) : (
    <Badge variant="success" dot>
      Up to date
    </Badge>
  );
}

function noteOf(
  state: KnowledgeState,
  left: number,
  stopped: SyncStop | null,
): string {
  if (state.phase === "waiting")
    return `Google's free quota for this minute is used up. It goes on in ${String(state.seconds)} seconds; keep this page open.`;
  if (state.phase === "working")
    return "Keep this page open. What is done stays done.";
  if (state.phase === "background")
    return "An update is running in the background. Press Update knowledge to follow it here.";
  if (!left) return "";
  const why = stopped ? WHY[stopped.reason] : "Update knowledge to add them.";
  return `${why} Until then the assistant finds the rest by its words only, or in its old text.`.trim();
}

/** How much of the site the assistant knows, and what is left. */
export function KnowledgeProgressBar({
  progress: { documents, waiting, passages, ready },
  gone,
  stopped,
  state,
}: {
  progress: KnowledgeProgress;
  /** Documents that will be taken out. */
  gone: number;
  stopped: SyncStop | null;
  state: KnowledgeState;
}) {
  const left = waiting + gone;
  // Never 100 while something is left.
  const percent = passages ? Math.floor((ready / passages) * 100) : 0;
  const note = noteOf(state, left, stopped);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm font-medium">
          {number.format(documents - waiting)} of{" "}
          {plural(documents, "document")} ready
        </p>
        {badgeOf(state, left)}
      </div>
      <LoadingBar
        label="Knowledge that is ready"
        value={percent}
        size="lg"
        tone={left || state.phase !== "idle" ? "brand" : "success"}
        showValue
      />
      <p className="text-xs text-muted-foreground">
        {number.format(ready)} of {plural(passages, "passage")}. Every project,
        post and part of your profile is one document; long ones are cut into
        passages.
      </p>
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </div>
  );
}
