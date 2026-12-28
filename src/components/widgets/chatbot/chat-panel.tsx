"use client";

import { Bot, Info, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ContactDraft } from "@/lib/assistant/chat";
import { motionAllowed } from "@/lib/motion";
import { ChatInput } from "./chat-input";
import { AnswerMessage, Bubble } from "./chat-message";
import { ContactLine, type ChatContact } from "./contact-line";
import { ContactView } from "./contact-view";
import { DeleteChat } from "./delete-chat";
import { textOf, useAssistant } from "./use-assistant";

const SUGGESTIONS = [
  "What has Mamun built with Shopify?",
  "Which stack does he use most?",
  "Is he open to remote roles?",
];

/** How close to the end a reader must be for the window to follow the answer. */
const NEAR_END = 120;

/** Conversation view inside the chat sheet. */
export function ChatPanel({
  contact,
  onNavigate,
}: {
  contact: ChatContact;
  /** A link was followed: the window makes room for the page. */
  onNavigate: () => void;
}) {
  const chat = useAssistant();
  const { messages, busy, error, state } = chat;
  const [draft, setDraft] = useState<ContactDraft | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);

  useEffect(() => {
    // Somebody who scrolled up to read is left alone.
    if (!atEnd.current) return;
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: motionAllowed() && !busy ? "smooth" : "auto",
    });
  }, [messages, busy, error, draft]);

  const ask = (question: string) => {
    atEnd.current = true;
    chat.ask(question);
  };

  if (draft)
    return (
      <ContactView
        draft={draft}
        onNavigate={onNavigate}
        onBack={() => {
          setDraft(null);
        }}
      />
    );

  const last = messages.at(-1);
  const waiting = busy && (last?.role !== "assistant" || !textOf(last));
  return (
    <div className="flex h-full flex-col gap-4" data-lenis-prevent>
      <div className="flex items-start gap-2 rounded-2xl border border-border-strong bg-muted px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
        <Info
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0 text-secondary-strong"
        />
        {state === "unavailable" ? (
          <ContactLine contact={contact}>
            The assistant is taking a break.
          </ContactLine>
        ) : (
          <p className="flex-1">
            I&apos;m an AI. I answer from this site and can be wrong, so check
            the sources. Please don&apos;t share anything private.
          </p>
        )}
        {messages.length ? <DeleteChat onDelete={chat.forget} /> : null}
      </div>

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        // Read out once, when the answer is complete.
        aria-busy={busy}
        aria-label="Conversation"
        tabIndex={0}
        onScroll={({ currentTarget: list }) => {
          atEnd.current =
            list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_END;
        }}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-sm pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Bubble from="assistant">
          Hi! I&apos;m Mamun&apos;s portfolio assistant. Ask about his projects,
          stack, or availability.
        </Bubble>
        {messages.map((message) =>
          message.role === "user" ? (
            <Bubble key={message.id} from="user">
              {textOf(message)}
            </Bubble>
          ) : (
            <AnswerMessage
              key={message.id}
              message={message}
              finished={message !== last || (!busy && !error)}
              rating={chat.ratings[message.id] ?? null}
              onRate={(rating) => void chat.rate(message.id, rating)}
              onContact={setDraft}
              onNavigate={onNavigate}
            />
          ),
        )}
        {waiting ? (
          <div className="inline-flex items-center gap-2 self-start rounded-2xl border border-border bg-card-solid px-3.5 py-2.5 text-sm text-muted-foreground">
            <Bot aria-hidden="true" className="size-4" /> Thinking…
          </div>
        ) : null}
        {error && !busy ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-2 rounded-2xl border border-border-strong bg-muted px-3.5 py-2.5 text-sm"
          >
            <p>{error.message}</p>
            <ContactLine contact={contact}>Or ask Mamun directly.</ContactLine>
            <Button variant="outline" size="xs" onClick={chat.retry}>
              <RotateCcw aria-hidden="true" /> Try again
            </Button>
          </div>
        ) : null}
      </div>

      {state === "ready" && messages.length === 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Suggested questions">
          {SUGGESTIONS.map((question) => (
            <li key={question}>
              <button
                type="button"
                onClick={() => {
                  ask(question);
                }}
                className="min-h-9 rounded-full border border-border-strong bg-muted px-3 text-xs text-foreground transition-colors hover:border-primary hover:bg-primary/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {question}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <ChatInput
        busy={busy}
        disabled={state !== "ready"}
        onAsk={ask}
        onStop={chat.stop}
      />
    </div>
  );
}
