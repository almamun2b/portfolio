"use client";

import { ErrorState } from "@/components/admin/error-state";

export default function ConversationError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState {...props} title="This conversation could not load" />;
}
