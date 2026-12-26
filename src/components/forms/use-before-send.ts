import { useState } from "react";

/** Runs before a form is sent. Gives what went wrong, or null; may change fields. */
export type BeforeSend = () => Promise<string | null>;

/** What fields still have to do once the form is right and before it is sent, such as uploading files. */
export function useBeforeSend() {
  const [steps] = useState(() => new Set<BeforeSend>());
  const [api] = useState(() => ({
    /** For a field; call the result when it is gone. */
    add: (step: BeforeSend) => {
      steps.add(step);
      return () => {
        steps.delete(step);
      };
    },
    /** The first problem, or null when the form can be sent. */
    run: async () => {
      for (const step of steps) {
        const problem = await step();
        if (problem) return problem;
      }
      return null;
    },
    any: () => steps.size > 0,
  }));
  return api;
}
