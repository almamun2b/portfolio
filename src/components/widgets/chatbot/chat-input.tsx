"use client";

import { SendHorizontal, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { MAX_QUESTION } from "@/lib/assistant/chat";

export function ChatInput({
  busy,
  disabled,
  onAsk,
  onStop,
}: {
  busy: boolean;
  disabled: boolean;
  onAsk: (question: string) => void;
  onStop: () => void;
}) {
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // On a touch screen this would push the keyboard over the conversation.
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus();
  }, []);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // What is typed during an answer waits for it.
        if (busy || disabled || !draft.trim()) return;
        onAsk(draft);
        setDraft("");
      }}
      className="flex items-center gap-2 rounded-full border border-input bg-card px-2 py-1.5 focus-within:border-primary"
    >
      <label htmlFor="chat-input" className="sr-only">
        Your question
      </label>
      <input
        id="chat-input"
        ref={input}
        value={draft}
        maxLength={MAX_QUESTION}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        placeholder="Ask about my work…"
        autoComplete="off"
        // Smaller than 16px, an iPhone zooms in on it.
        className="min-w-0 flex-1 bg-transparent px-2 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
      />
      {busy ? (
        <IconButton
          label="Stop"
          variant="primary"
          size="icon-sm"
          onClick={onStop}
        >
          <Square aria-hidden="true" />
        </IconButton>
      ) : (
        <IconButton
          label="Send"
          type="submit"
          variant="primary"
          size="icon-sm"
          disabled={disabled || draft.trim() === ""}
        >
          <SendHorizontal aria-hidden="true" />
        </IconButton>
      )}
    </form>
  );
}
