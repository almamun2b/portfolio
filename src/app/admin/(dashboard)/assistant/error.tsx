"use client";

import { ErrorState } from "@/components/admin/error-state";

export default function AssistantError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState {...props} title="The questions could not load" />;
}
