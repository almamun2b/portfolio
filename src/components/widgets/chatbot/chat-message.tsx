"use client";

import { cn } from "cn";
import { MessageSquareText, ThumbsDown, ThumbsUp } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import type {
  AssistantMessage,
  ChatTurnDTO,
  ContactDraft,
} from "@/lib/assistant/chat";
import type { AnswerLink, AnswerPart } from "@/lib/assistant/citations";
import { formatAnswer, type AnswerBlock } from "@/lib/assistant/format-answer";
import { textOf } from "./use-assistant";

export function Bubble({
  from,
  children,
}: {
  from: "user" | "assistant";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed wrap-break-word",
        from === "user"
          ? "self-end rounded-br-md bg-gradient-button text-primary-foreground"
          : "self-start rounded-bl-md border border-border bg-card-solid text-foreground",
      )}
    >
      <span className="sr-only">
        {from === "user" ? "You: " : "Assistant: "}
      </span>
      {children}
    </div>
  );
}

const LINK =
  "rounded-sm font-medium text-primary-strong underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Text, with the number of a source where the answer names one. */
function Line({
  parts,
  onNavigate,
}: {
  parts: AnswerPart[];
  onNavigate: () => void;
}) {
  return parts.map((part, i) =>
    typeof part === "string"
      ? part
      : part.map((link) => (
          <Link
            key={`${String(i)}-${String(link.label)}`}
            href={link.url as Route}
            onClick={onNavigate}
            aria-label={`Source ${String(link.label)}: ${link.title}`}
            className={cn(LINK, "ml-0.5 align-super text-xs")}
          >
            {link.label}
          </Link>
        )),
  );
}

function Block({
  block: { kind, lines },
  onNavigate,
}: {
  block: AnswerBlock;
  onNavigate: () => void;
}) {
  if (kind === "text")
    return (
      <p>
        <Line parts={lines[0] ?? []} onNavigate={onNavigate} />
      </p>
    );
  const List = kind === "bullets" ? "ul" : "ol";
  return (
    <List
      className={cn(
        "flex flex-col gap-1 pl-5",
        kind === "bullets" ? "list-disc" : "list-decimal",
      )}
    >
      {lines.map((parts, i) => (
        <li key={i}>
          <Line parts={parts} onNavigate={onNavigate} />
        </li>
      ))}
    </List>
  );
}

function Sources({
  links,
  onNavigate,
}: {
  links: AnswerLink[];
  onNavigate: () => void;
}) {
  return (
    <ol
      aria-label="Sources"
      className="mt-2.5 flex flex-col gap-1.5 border-t border-border pt-2.5 text-xs"
    >
      {links.map((link) => (
        <li key={link.url} className="flex gap-1.5">
          <span aria-hidden="true" className="text-muted-foreground">
            {link.label}
          </span>
          <Link href={link.url as Route} onClick={onNavigate} className={LINK}>
            {link.title}
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** One answer: the text, where it comes from, and what to do with it. */
export function AnswerMessage({
  message,
  finished,
  rating,
  onRate,
  onContact,
  onNavigate,
}: {
  message: AssistantMessage;
  finished: boolean;
  rating: ChatTurnDTO["rating"];
  onRate: (rating: 1 | -1) => void;
  onContact: (draft: ContactDraft) => void;
  onNavigate: () => void;
}) {
  const text = textOf(message);
  if (!text) return null;
  const sources =
    message.parts.find((part) => part.type === "data-sources")?.data ?? [];
  const contact = message.parts.find((p) => p.type === "data-contact")?.data;
  const { blocks, links } = formatAnswer(text, sources);
  return (
    <>
      <Bubble from="assistant">
        <div className="inline-flex w-full flex-col gap-2">
          {blocks.map((block, i) => (
            <Block key={i} block={block} onNavigate={onNavigate} />
          ))}
        </div>
        {finished && links.length ? (
          <Sources links={links} onNavigate={onNavigate} />
        ) : null}
      </Bubble>
      {contact ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => {
            onContact(contact);
          }}
        >
          <MessageSquareText aria-hidden="true" /> Send this as a message
        </Button>
      ) : null}
      {finished ? (
        <div
          role="group"
          aria-label="Was this answer helpful?"
          className="-mt-2 flex self-start"
        >
          <IconButton
            label="Helpful"
            size="icon-xs"
            aria-pressed={rating === 1}
            className="text-muted-foreground aria-pressed:text-primary-strong"
            onClick={() => {
              onRate(1);
            }}
          >
            <ThumbsUp aria-hidden="true" />
          </IconButton>
          <IconButton
            label="Not helpful"
            size="icon-xs"
            aria-pressed={rating === -1}
            className="text-muted-foreground aria-pressed:text-primary-strong"
            onClick={() => {
              onRate(-1);
            }}
          >
            <ThumbsDown aria-hidden="true" />
          </IconButton>
        </div>
      ) : null}
    </>
  );
}
