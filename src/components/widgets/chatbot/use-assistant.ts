"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai/ui";
import { useEffect, useState } from "react";
import {
  CHAT_API,
  type AssistantMessage,
  type ChatStateDTO,
  type ChatTurnDTO,
} from "@/lib/assistant/chat";

const FAILED = "That didn't work. Check your connection and try again.";

/** The site's API explains itself in `message`; anything else gets a sentence of ours. */
async function problemOf(response: Response): Promise<string> {
  try {
    const { message } = (await response.json()) as { message?: unknown };
    return typeof message === "string" ? message : FAILED;
  } catch {
    return FAILED;
  }
}

async function call(init?: RequestInit): Promise<Response> {
  const response = await fetch(CHAT_API, {
    ...init,
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) throw new Error(await problemOf(response));
  return response;
}

export const textOf = (message: AssistantMessage | undefined) =>
  message?.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("") ??
  "";

const transport = new DefaultChatTransport<AssistantMessage>({
  api: CHAT_API,
  // Only the question. The server keeps the conversation, so nobody can send
  // it answers that it never gave.
  prepareSendMessagesRequest: ({ messages }) => ({
    body: { question: textOf(messages.findLast((m) => m.role === "user")) },
  }),
  fetch: async (input, init) => {
    let response: Response;
    try {
      response = await fetch(input, init);
    } catch (error) {
      if (init?.signal?.aborted) throw error;
      throw new Error(FAILED, { cause: error });
    }
    if (!response.ok) throw new Error(await problemOf(response));
    return response;
  },
});

const toMessages = (turn: ChatTurnDTO): AssistantMessage[] => [
  {
    id: `${turn.id}-question`,
    role: "user",
    parts: [{ type: "text", text: turn.question }],
  },
  {
    id: turn.id,
    role: "assistant",
    parts: [
      { type: "data-sources", data: turn.sources },
      { type: "text", text: turn.answer },
      ...(turn.contact
        ? [{ type: "data-contact" as const, data: turn.contact }]
        : []),
    ],
  },
];

/** The conversation behind the chat window, and what a visitor can do with it. */
export function useAssistant() {
  const chat = useChat<AssistantMessage>({ transport, throttle: 50 });
  const { setMessages } = chat;
  const [state, setState] = useState<"loading" | "ready" | "unavailable">(
    "loading",
  );
  const [ratings, setRatings] = useState<Record<string, ChatTurnDTO["rating"]>>(
    {},
  );

  useEffect(() => {
    let current = true;
    call()
      .then((response) => response.json() as Promise<{ data: ChatStateDTO }>)
      .then(({ data }) => {
        if (!current) return;
        setMessages(data.turns.flatMap(toMessages));
        setRatings(Object.fromEntries(data.turns.map((t) => [t.id, t.rating])));
        setState(data.available ? "ready" : "unavailable");
      })
      .catch(() => {
        if (current) setState("unavailable");
      });
    return () => {
      current = false;
    };
  }, [setMessages]);

  return {
    messages: chat.messages,
    state,
    error: chat.error,
    /** From the question until the last word. */
    busy: chat.status === "submitted" || chat.status === "streaming",
    ratings,
    ask: (question: string) => {
      const text = question.trim();
      if (text) void chat.sendMessage({ text });
    },
    retry: () => void chat.regenerate(),
    stop: () => void chat.stop(),
    rate: async (turnId: string, rating: 1 | -1) => {
      const before = ratings[turnId] ?? null;
      const next = before === rating ? null : rating;
      setRatings((all) => ({ ...all, [turnId]: next }));
      try {
        await call({
          method: "PATCH",
          body: JSON.stringify({ turnId, rating: next }),
        });
      } catch {
        setRatings((all) => ({ ...all, [turnId]: before }));
      }
    },
    /** Deletes it on the server as well. Throws when that failed. */
    forget: async () => {
      await chat.stop();
      await call({ method: "DELETE" });
      chat.clearError();
      setMessages([]);
      setRatings({});
    },
  };
}
