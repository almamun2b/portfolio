"use client";

import { ErrorState } from "@/components/admin/error-state";

export default function MediaError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState {...props} title="Media could not load" />;
}
