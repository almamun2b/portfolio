import { Badge } from "@/components/ui/badge";
import type { Outcome } from "@/lib/assistant/admin";

export const OUTCOME_LABELS: Record<Outcome, string> = {
  ANSWERED: "Answered",
  UNANSWERED: "No answer found",
  STOPPED: "Stopped",
  FAILED: "Failed",
};

const VARIANTS = {
  ANSWERED: "success",
  UNANSWERED: "warning",
  STOPPED: "outline",
  FAILED: "danger",
} as const;

export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  return <Badge variant={VARIANTS[outcome]}>{OUTCOME_LABELS[outcome]}</Badge>;
}

/** What the visitor's thumb said; nothing without one. */
export function RatingBadge({ rating }: { rating: 1 | -1 | null }) {
  if (rating === null) return null;
  return rating === 1 ? (
    <Badge variant="success">Helpful</Badge>
  ) : (
    <Badge variant="danger">Not helpful</Badge>
  );
}
